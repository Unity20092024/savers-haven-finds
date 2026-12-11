import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { resolveProductImage } from "./product-images";
import { socialMetadataSchema } from "./social-metadata";
import { seoKind, seoListSearch, seoPage, seoSlug, type SeoKind } from "./seo-studio";

async function editorDatabase(context: Parameters<typeof verifyAdmin>[0]) {
  await verifyAdmin(context);
  return (await import("@/integrations/supabase/client.server")).getSupabaseAdmin();
}

async function verifyAdmin({
  supabase,
  userId,
}: {
  supabase: Awaited<
    ReturnType<typeof import("@/integrations/supabase/client.server").createPublicServerSupabase>
  >;
  userId: string;
}) {
  const access = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (access.error || !access.data) throw new Error("Administrator access required.");
}

function object(value: Json | undefined): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function report(error: { code: string; message: string } | null, fallback: string) {
  if (error?.code === "PGRST202" || error?.code === "42703" || error?.code === "PGRST204")
    throw new Error("This environment needs the SEO Studio database migration.");
  if (error?.code === "23505") throw new Error("That URL slug is already in use.");
  if (error?.code === "P0001") throw new Error(error.message);
  if (error) throw new Error(fallback);
}

const identity = z.object({ kind: seoKind, id: z.uuid() });
async function loadRecord(
  db: Awaited<ReturnType<typeof editorDatabase>>,
  kind: SeoKind,
  id: string,
) {
  if (kind === "product") {
    const [item, settings] = await Promise.all([
      db
        .from("products")
        .select("id,title,slug,short_description,primary_image_url,is_published,seo_slug_locked")
        .eq("id", id)
        .maybeSingle(),
      db.from("site_settings").select("value").eq("key", "homepage_design").maybeSingle(),
    ]);
    report(item.error ?? settings.error, "Could not read the product metadata.");
    if (!item.data) return null;
    const row = item.data;
    const appearance = object(object(object(settings.data?.value)["productAppearance"])[id]);
    return {
      slug: row.slug,
      title: row.title,
      description: row.short_description,
      image: resolveProductImage(row.primary_image_url),
      published: row.is_published,
      locked: row.seo_slug_locked || row.is_published,
      original: object(appearance["social"]),
      appearance,
    };
  }
  if (kind === "article") {
    const item = await db
      .from("articles")
      .select("id,title,slug,excerpt,image_url,appearance,published_at,first_published_at")
      .eq("id", id)
      .maybeSingle();
    report(item.error, "Could not read the article metadata.");
    if (!item.data) return null;
    const row = item.data;
    const published = !!row.published_at && Date.parse(row.published_at) <= Date.now();
    const appearance = object(row.appearance);
    return {
      slug: row.slug,
      title: row.title,
      description: row.excerpt,
      image: row.image_url,
      published,
      locked: published || !!row.first_published_at,
      original: object(appearance["social"]),
      appearance,
    };
  }
  const item = await db
    .from("community_activities")
    .select("id,title,prompt,option_images,published,seo_slug,seo_slug_locked,social_metadata")
    .eq("kind", kind)
    .eq("id", id)
    .maybeSingle();
  report(item.error, "Could not read the activity metadata.");
  if (!item.data) return null;
  const row = item.data;
  return {
    slug: row.seo_slug ?? "",
    title: row.title,
    description: row.prompt,
    image: row.option_images?.find(Boolean) ?? "",
    published: row.published,
    locked: row.seo_slug_locked || row.published,
    original: object(row.social_metadata),
    appearance: {},
  };
}

export const listSeoContent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => seoListSearch.parse(input))
  .handler(async ({ context, data }) => {
    const db = await editorDatabase(context);
    const [result, categories] = await Promise.all([
      db.rpc("admin_seo_catalog", {
        p_kind: data.kind,
        p_search: data.q,
        p_status: data.status,
        p_category: data.category,
        p_quality: data.quality,
        p_sort: data.sort,
        p_page: data.page,
        p_size: data.size,
      }),
      data.kind === "product"
        ? db.from("categories").select("id,name").order("name").limit(100)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (result.error?.code === "PGRST202") return { available: false as const };
    report(result.error ?? categories.error, "Could not load the SEO catalog.");
    return {
      available: true as const,
      ...seoPage.parse(result.data),
      categories: categories.data ?? [],
    };
  });

export const getSeoContent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => identity.parse(input))
  .handler(async ({ context, data }) => {
    const db = await editorDatabase(context);
    const row = await loadRecord(db, data.kind, data.id);
    if (!row) return null;
    const { slug, title, description, image, published, locked, original } = row;
    return {
      slug,
      title,
      description,
      image,
      published,
      locked,
      revision: await revision(original, slug),
      social: socialMetadataSchema.parse(original),
    };
  });

async function revision(value: Record<string, Json | undefined>, slug: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify([value, slug])),
  );
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const saveSeoContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    identity
      .extend({
        slug: seoSlug,
        social: socialMetadataSchema,
        revision: z.string().length(64),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const db = await editorDatabase(context);
    const row = await loadRecord(db, data.kind, data.id);
    if (!row) throw new Error("This record could not be found.");
    if (data.revision !== (await revision(row.original, row.slug)))
      throw new Error("SEO changed since opening the editor. Reload before saving.");
    if (row.locked && row.slug !== data.slug) throw new Error("Published URLs are permanent.");
    if (!data.slug && (data.kind === "product" || data.kind === "article"))
      throw new Error("Enter a URL slug.");
    const social = { ...row.original, ...data.social };
    for (const key of Object.keys(socialMetadataSchema.shape)) {
      if (!(key in data.social)) delete social[key as keyof typeof social];
    }
    if (data.kind === "product") {
      const result = await db.rpc("admin_save_product_seo", {
        p_id: data.id,
        p_slug: data.slug,
        p_social: social,
        p_expected_slug: row.slug,
        p_expected_social: row.original,
      });
      report(result.error, "Could not save product metadata.");
    } else if (data.kind === "article") {
      const result = await db
        .from("articles")
        .update({ slug: data.slug, appearance: { ...row.appearance, social } })
        .eq("id", data.id)
        .eq("slug", row.slug)
        .eq("appearance", JSON.stringify(row.appearance))
        .select("id")
        .maybeSingle();
      report(result.error, "Could not save article metadata.");
      if (!result.data) throw new Error("This article was updated. Reload before saving.");
    } else {
      let query = db
        .from("community_activities")
        .update({ seo_slug: data.slug || null, social_metadata: social })
        .eq("id", data.id)
        .eq("kind", data.kind)
        .eq("social_metadata", JSON.stringify(row.original));
      query = row.slug ? query.eq("seo_slug", row.slug) : query.is("seo_slug", null);
      const result = await query.select("id").maybeSingle();
      report(result.error, "Could not save activity metadata.");
      if (!result.data) throw new Error("This activity was updated. Reload before saving.");
    }
    return true;
  });
