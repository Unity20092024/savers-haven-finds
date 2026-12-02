import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";
import { supabaseFetch } from "./fetch";

const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
let admin: SupabaseClient<Database> | undefined;

export function createPublicServerSupabase(token?: string) {
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Configure the public Supabase URL and publishable key.");
  return createClient<Database>(url, key, {
    auth,
    global: {
      fetch: supabaseFetch(key),
      ...(token ? { headers: { Authorization: "Bearer " + token } } : {}),
    },
  });
}

// Only server routes and server functions may call this. The key bypasses RLS.
export function getSupabaseAdmin() {
  if (admin) return admin;
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_SECRET_KEY"];
  if (!url || !key) throw new Error("Configure SUPABASE_SECRET_KEY in the server environment.");
  admin = createClient<Database>(url, key, { auth, global: { fetch: supabaseFetch(key) } });
  return admin;
}
