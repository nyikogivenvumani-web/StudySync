-- Migration: 20261207000000_protect_profile_role.sql
-- Security fix: stop students from promoting themselves to admin.
--
-- The "Users can update their own profile" policy lets a user update any column
-- of their own row, including `role`. Because the API trusts profiles.role for
-- admin checks, a student could call Supabase directly and set role = 'admin'.
-- RLS policies cannot restrict individual columns, so a trigger blocks role
-- changes made through the client roles (anon/authenticated) unless the caller
-- is already an admin. Server-side changes (postgres, service_role) still work.

CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND current_user IN ('anon', 'authenticated')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can change a user role'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER protect_profile_role
  BEFORE UPDATE OF role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_self_escalation();
