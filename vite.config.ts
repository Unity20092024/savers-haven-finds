import { Buffer } from "node:buffer";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

function isPrivilegedSupabaseKey(value: string): boolean {
  if (value.trim().startsWith("sb_secret_")) return true;

  const [, payload, signature] = value.trim().split(".");
  if (!payload || !signature) return false;

  try {
    const decoded: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof decoded !== "object" || decoded === null || !("role" in decoded)) return false;
    return ["service_role", "supabase_admin", "postgres"].some((role) => role === decoded.role);
  } catch {
    return false;
  }
}

export default defineConfig(({ mode }) => {
  for (const [name, value] of Object.entries(loadEnv(mode, process.cwd(), "VITE_"))) {
    if (
      /^VITE_SUPABASE_(?:SECRET|SERVICE_ROLE)_KEY$/.test(name) ||
      isPrivilegedSupabaseKey(value)
    ) {
      throw new Error(
        name +
          " would expose a privileged Supabase key. Use the Worker secret SUPABASE_SECRET_KEY.",
      );
    }
  }

  return {
    plugins: [
      cloudflare({ viteEnvironment: { name: "ssr" } }),
      tanstackStart({ server: { entry: "server" } }),
      react(),
      tailwindcss(),
      tsconfigPaths(),
    ],
  };
});
