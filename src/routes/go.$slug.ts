import { createFileRoute } from "@tanstack/react-router";
import { offerId } from "@/lib/affiliate-offers";
import { isValidAffiliateUrl } from "@/lib/deals-logic";

const SAFE_SLUG_RE = /^[a-z0-9-]+$/;

export const Route = createFileRoute("/go/$slug")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const slug = (params.slug ?? "").trim().toLowerCase();
        if (!slug || !SAFE_SLUG_RE.test(slug)) {
          return new Response("Deal not found", { status: 404 });
        }

        const url = new URL(request.url);
        const sourceTag = (url.searchParams.get("src") ?? "storefront").slice(0, 64);
        const referrer = (request.headers.get("referer") ?? "").slice(0, 500);

        const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
        const supabaseAdmin = getSupabaseAdmin();
        const alternate = url.searchParams.get("offer");
        if (alternate !== null && !offerId.safeParse(alternate).success)
          return new Response("Deal not found", { status: 404 });
        const args = { p_slug: slug, p_referrer: referrer, p_source_tag: sourceTag };
        const { data, error } = alternate
          ? await supabaseAdmin.rpc("record_product_offer_click", { ...args, p_offer: alternate })
          : await supabaseAdmin.rpc("record_product_click", args);

        if (error) {
          return new Response("Deal unavailable", { status: 404 });
        }

        const target = data?.[0]?.affiliate_url;
        if (!target || !isValidAffiliateUrl(target)) {
          return new Response("Deal not found", { status: 404 });
        }

        return new Response(null, {
          status: 302,
          headers: {
            Location: target,
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer-when-downgrade",
          },
        });
      },
    },
  },
});
