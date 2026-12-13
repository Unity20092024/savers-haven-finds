import { createFileRoute } from "@tanstack/react-router";
import { articleMediaEtag, isArticleMediaPath } from "@/lib/article-media";
import { isActiveAd } from "@/lib/homepage-editorial";
import type { Json } from "@/integrations/supabase/types";
import { readDesign } from "@/lib/editorial";

const SAFE_PATH_RE = /^products\/[a-zA-Z0-9._/-]+$/;

export const Route = createFileRoute("/api/public/media/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const rawPath = (params._splat ?? "").replace(/^\/+/, "");
        if (!rawPath || rawPath.includes("..") || !SAFE_PATH_RE.test(rawPath)) {
          return new Response("Not found", { status: 404 });
        }

        const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
        const supabaseAdmin = getSupabaseAdmin();
        const reference = "storage:" + rawPath;
        if (rawPath.startsWith("products/article-media/")) {
          if (!isArticleMediaPath(rawPath)) return new Response("Not found", { status: 404 });
          const now = new Date().toISOString();
          const records = () =>
            supabaseAdmin.from("articles").select("id").lte("published_at", now).limit(1);
          const blockReferences: Json[][] = [
            [{ kind: "image", url: reference }],
            [{ kind: "gallery", photos: [{ url: reference }] }],
            [{ kind: "comparison", before: { url: reference } }],
            [{ kind: "comparison", after: { url: reference } }],
            [{ kind: "flip", frontImage: reference }],
            [{ kind: "flip", backImage: reference }],
            [{ kind: "convo", messages: [{ avatar: reference }] }],
            [{ kind: "convo", messages: [{ photo: { url: reference } }] }],
            [{ kind: "list", items: [{ photo: { url: reference } }] }],
            [{ kind: "personality", coverImage: reference }],
            [{ kind: "personality", questions: [{ options: [{ image: reference }] }] }],
            [{ kind: "personality", outcomes: [{ image: reference }] }],
          ];
          const filters = [
            `image_url.eq.${reference}`,
            `author_avatar_url.eq.${reference}`,
            `appearance->social->>image.eq.${reference}`,
            `appearance->social->x->>image.eq.${reference}`,
            // Quote each JSON operand for PostgREST's OR expression.
            ...blockReferences.map(
              (filter) => `blocks.cs.${JSON.stringify(JSON.stringify(filter))}`,
            ),
          ];
          const [proof, activity, matchup, setting] = await Promise.all([
            records().or(filters.join(",")),
            supabaseAdmin
              .from("community_activities")
              .select("id")
              .eq("published", true)
              .or(
                `social_metadata->>image.eq.${reference},social_metadata->x->>image.eq.${reference}`,
              )
              .limit(1),
            supabaseAdmin
              .from("community_activities")
              .select("id")
              .eq("published", true)
              .contains("option_images", [reference])
              .limit(1),
            supabaseAdmin
              .from("site_settings")
              .select("value")
              .eq("key", "homepage_design")
              .eq("is_public", true)
              .maybeSingle(),
          ]);
          const productIds = Object.entries(readDesign(setting.data?.value).productAppearance ?? {})
            .filter(
              ([, appearance]) =>
                appearance.social?.image === reference || appearance.social?.x?.image === reference,
            )
            .map(([id]) => id);
          let publishedProduct = false;
          if (!proof.data?.length && !activity.data?.length && !matchup.data?.length) {
            for (let start = 0; start < productIds.length; start += 100) {
              const product = await supabaseAdmin
                .from("products")
                .select("id")
                .eq("is_published", true)
                .in("id", productIds.slice(start, start + 100))
                .limit(1);
              if (product.data?.length) {
                publishedProduct = true;
                break;
              }
            }
          }
          if (
            !proof.data?.length &&
            !activity.data?.length &&
            !matchup.data?.length &&
            !publishedProduct
          )
            return new Response("Not found", { status: 404 });
        } else if (rawPath.startsWith("products/editorial/")) {
          const { data: setting } = await supabaseAdmin
            .from("site_settings")
            .select("value")
            .eq("key", "homepage_design")
            .eq("is_public", true)
            .maybeSingle();
          const design = readDesign(setting?.value);
          const used =
            Object.values(design.sections).some(
              (section) => section?.visible && section.artUrl === reference,
            ) ||
            Object.values(design.categories).some((category) => category.image === reference) ||
            Object.values(design.discoveryCollections ?? {}).some(
              (tile) => tile?.image === reference,
            ) ||
            Object.values(design.editorialPromotions ?? {}).some(
              (tile) => tile?.visible && tile.image === reference,
            ) ||
            design.aboutTeam?.some((member) => member.name && member.image === reference) ||
            design.ads?.some(
              (ad) => ad.image === reference && isActiveAd(ad, new Date().toISOString()),
            );
          if (!used) return new Response("Not found", { status: 404 });
        } else {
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
        }

        const bucket = supabaseAdmin.storage.from("product-images");
        const etag = isArticleMediaPath(rawPath) ? articleMediaEtag(rawPath) : null;
        const cache = { "Cache-Control": "public, no-cache", ...(etag ? { ETag: etag } : {}) };
        if (
          etag &&
          request.headers
            .get("If-None-Match")
            ?.split(",")
            .some((value) => value.trim().replace(/^W\//, "") === etag)
        ) {
          const object = await bucket.info(rawPath);
          if (!object.error) return new Response(null, { status: 304, headers: cache });
        }
        const { data, error } = await bucket.download(rawPath);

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
            ...cache,
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
