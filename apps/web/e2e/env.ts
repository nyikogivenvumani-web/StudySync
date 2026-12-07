// Fake hosts: every request to them is answered inside the browser by the
// mocks in mockBackend.ts, so the suite needs no Supabase project, API server
// or secrets.
export const SUPABASE_URL = "http://supabase.e2e.test";
export const API_URL = "http://api.e2e.test";
