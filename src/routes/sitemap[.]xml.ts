import { createFileRoute } from "@tanstack/react-router";

const urls = [
  "/",
  "/deals",
  "/categories",
  "/featured",
  "/trending",
  "/today",
  "/hot",
  "/articles",
  "/about",
  "/contact",
  "/affiliate-disclosure",
  "/privacy",
  "/terms",
];
const xmlText = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { createPublicServerSupabase } =
          await import("@/integrations/supabase/client.server");
        const supabase = createPublicServerSupabase();
        const limit = 250;
        const now = new Date().toISOString();
        let offset = 0;
        const entries = [...urls];
        while (true) {
          const [products, categories, articles] = await Promise.all([
            supabase
              .from("products")
              .select("slug")
              .eq("is_published", true)
              .order("id")
              .range(offset, offset + limit - 1),
            supabase
              .from("categories")
              .select("slug")
              .order("id")
              .range(offset, offset + limit - 1),
            supabase
              .from("articles")
              .select("slug")
              .lte("published_at", now)
              .order("id")
              .range(offset, offset + limit - 1),
          ]);
          if (
            products.error ||
            categories.error ||
            (articles.error && articles.error.code !== "PGRST205")
          ) {
            return new Response("Sitemap unavailable.", { status: 503 });
          }
          for (const { slug } of products.data ?? [])
            entries.push("/deals/" + encodeURIComponent(slug));
          for (const { slug } of categories.data ?? [])
            entries.push("/categories/" + encodeURIComponent(slug));
          for (const { slug } of articles.data ?? [])
            entries.push("/articles/" + encodeURIComponent(slug));
          if (
            Math.max(
              products.data?.length ?? 0,
              categories.data?.length ?? 0,
              articles.data?.length ?? 0,
            ) < limit
          )
            break;
          offset += limit;
        }
        const origin = new URL(request.url).origin;
        const body = entries
          .map((path) => "<url><loc>" + xmlText(new URL(path, origin).href) + "</loc></url>")
          .join("");
        return new Response(
          '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            body +
            "</urlset>",
          {
            headers: {
              "content-type": "application/xml; charset=utf-8",
              "cache-control": "public, max-age=300",
            },
          },
        );
      },
    },
  },
});
