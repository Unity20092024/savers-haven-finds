import { createIsomorphicFn, createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const dotPreviewHost = "design-dippy-dot-experience-savers-haven.buzza2026.workers.dev";

function isDotPreview({ hostname, port }: URL) {
  return hostname === dotPreviewHost || (hostname === "127.0.0.1" && port === "3069");
}

export const onDotPreview = createIsomorphicFn()
  .server(() => isDotPreview(new URL(getRequest().url)))
  .client(() => isDotPreview(new URL(window.location.href)));

export const authorizeDotPreview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!isDotPreview(new URL(getRequest().url))) return false;
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return !error && data === true;
  });
