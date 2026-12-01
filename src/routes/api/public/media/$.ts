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

        const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
        const supabaseAdmin = getSupabaseAdmin();
        const reference = "storage:" + rawPath;
        const { data: references, error: lookupError } = await Promise.all([
          supabaseAdmin
            .from("products")
            .select("id")
            .eq("is_published", true)
            .eq("primary_image_url", reference)
            .limit(1),
          supabaseAdmin
            .from("products")
            .select("id")
            .eq("is_published", true)
            .contains("gallery_images", [reference])
            .limit(1),
        ]).then(([primary, gallery]) => ({
          data: (primary.data?.length ?? 0) + (gallery.data?.length ?? 0),
          error: primary.error ?? gallery.error,
        }));
        if (lookupError || !references) return new Response("Not found", { status: 404 });

        const { data, error } = await supabaseAdmin.storage
          .from("product-images")
          .download(rawPath);

        if (error || !data) {
          return new Response("Not found", { status: 404 });
        }

        const contentType = data.type;
        if (
          !["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(
            contentType,
          )
        ) {
          return new Response("Not found", { status: 404 });
        }
        return new Response(data, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, no-cache",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
