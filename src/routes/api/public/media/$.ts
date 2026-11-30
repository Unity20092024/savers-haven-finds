import { createFileRoute } from "@tanstack/react-router";

const SAFE_PATH_RE = /^products\/[a-zA-Z0-9._/-]+$/;

export const Route = createFileRoute("/api/public/media/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const rawPath = (params._splat ?? "").replace(/^\/+/, "");
        if (!rawPath || rawPath.includes("..") || !SAFE_PATH_RE.test(rawPath)) {
          return new Response("Not found", { status: 404 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage
          .from("product-images")
          .download(rawPath);

        if (error || !data) {
          return new Response("Not found", { status: 404 });
        }

        const contentType = data.type || "image/jpeg";
        return new Response(data, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=86400",
          },
        });
      },
    },
  },
});