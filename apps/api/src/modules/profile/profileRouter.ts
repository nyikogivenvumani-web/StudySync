import { Router, type Request, type Response } from "express";
import { supabaseAdmin, supabasePublic } from "../../config/supabase.js";
import { requireAuth } from "../../middleware/auth.js";

export const profileRouter = Router();

// Dev fallback store, used only when Supabase is not configured.
const devSelections = new Map<string, string[]>();

// GET /api/profile/modules - the signed-in student's active module codes
profileRouter.get("/modules", requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const client = supabaseAdmin || supabasePublic;
  if (!client) {
    res.json({ module_codes: devSelections.get(userId) ?? [] });
    return;
  }

  const { data, error } = await client
    .from("student_modules")
    .select("modules(code)")
    .eq("user_id", userId);

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  const codes = (data ?? [])
    .map((row) => (row.modules as unknown as { code: string } | null)?.code)
    .filter((code): code is string => Boolean(code));
  res.json({ module_codes: codes });
});

// PUT /api/profile/modules - replace the student's active modules
profileRouter.put("/modules", requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const codes = req.body?.module_codes;
  if (!Array.isArray(codes) || codes.some((c) => typeof c !== "string")) {
    res.status(400).json({ error: "module_codes must be an array of strings" });
    return;
  }

  const client = supabaseAdmin || supabasePublic;
  if (!client) {
    devSelections.set(userId, codes);
    res.json({ module_codes: codes });
    return;
  }

  let moduleIds: string[] = [];
  if (codes.length > 0) {
    const { data: found, error: findError } = await client
      .from("modules")
      .select("id, code")
      .in("code", codes);
    if (findError) {
      res.status(500).json({ error: findError.message });
      return;
    }
    moduleIds = (found ?? []).map((m) => m.id as string);
  }

  const { error: deleteError } = await client
    .from("student_modules")
    .delete()
    .eq("user_id", userId);
  if (deleteError) {
    res.status(500).json({ error: deleteError.message });
    return;
  }

  if (moduleIds.length > 0) {
    const { error: insertError } = await client
      .from("student_modules")
      .insert(moduleIds.map((module_id) => ({ user_id: userId, module_id })));
    if (insertError) {
      res.status(500).json({ error: insertError.message });
      return;
    }
  }

  res.json({ module_codes: codes });
});

// PUT /api/profile - update institution type
profileRouter.put("/", requireAuth, async (req: Request, res: Response) => {
  const type = req.body?.institution_type;
  if (type !== "College" && type !== "University") {
    res.status(400).json({ error: "institution_type must be College or University" });
    return;
  }
  const client = supabaseAdmin || supabasePublic;
  if (!client) {
    res.json({ institution_type: type });
    return;
  }
  const { error } = await client
    .from("profiles")
    .update({ institution_type: type })
    .eq("id", req.user!.id);
  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ institution_type: type });
});
