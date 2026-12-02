import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";
import { supabaseFetch } from "./fetch";

let client: SupabaseClient<Database> | undefined;

function getClient() {
  if (client) return client;
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Configure the public Supabase URL and publishable key.");
  client = createClient<Database>(url, key, {
    auth: { flowType: "pkce" },
    global: { fetch: supabaseFetch(key) },
  });
  return client;
}

export const supabase = new Proxy({} as SupabaseClient<Database>, {
  get(_, property) {
    const instance = getClient();
    const value: unknown = Reflect.get(instance, property);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
