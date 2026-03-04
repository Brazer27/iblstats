import { createClient } from "@supabase/supabase-js";

// Server-side client: use service_role key (DO NOT expose to client)
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!url || !serviceRoleKey) {
  throw new Error("Missing SUPABASE env vars (server).");
}

export const supabaseServer = createClient(url, serviceRoleKey, {
  auth: { persistSession: false },
});
