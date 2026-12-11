import { adminPage, likeContains } from "./admin-pagination";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { homeArticleSectionSchema } from "./homepage-editorial";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tables } from "@/integrations/supabase/types";
import {
  articleFormats,
  articleSchema,
  readArticleGlobals,
  articleGlobalSchema,
  type Article,
} from "./articles";
import { isValidAffiliateUrl } from "./deals-logic";

const selectArticleCard =
  "id,slug,title,excerpt,topic,image_url,image_alt,author_name,author_avatar_url,published_at,appearance,view_count";
const settingKey = "article_appearance_defaults";

function articleFromRow(row: Tables<"articles">): Article {
  return {
    ...articleSchema.parse(row),
    id: row.id,
    first_published_at: row.first_published_at,
    view_count: row.view_count,
  };
}

async function articleGlobals() {
  const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
  const { data, error } = await createPublicServerSupabase()
    .from("site_settings")
    .select("value")
    .eq("key", settingKey)
    .eq("is_public", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return readArticleGlobals(data?.value);
}

export const getPublishedArticlesFn = createServerFn({ method: "GET" })
  .validator((input) =>
    z
      .object({
        page: z.number().int().min(1).max(1000).default(1),
        limit: z.number().int().min(1).max(24).default(12),
        format: z.enum(articleFormats).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
    const start = (data.page - 1) * data.limit;
    let query = createPublicServerSupabase()
      .from("articles")
      .select(selectArticleCard, { count: "exact" })
      .lte("published_at", new Date().toISOString());
    if (data.format === "article")
      query = query.or("appearance->>format.is.null,appearance->>format.eq.article");
    else if (data.format) query = query.eq("appearance->>format", data.format);
    const [result, defaults] = await Promise.all([
      query
        .order("published_at", { ascending: false })
        .order("id")
        .range(start, start + data.limit - 1),
      articleGlobals(),
    ]);
    if (result.error && result.error.code !== "PGRST205") throw new Error(result.error.message);
    return { articles: result.data ?? [], total: result.count ?? 0, defaults };
  });

export const getHomepageArticles = createServerFn({ method: "GET" })
  .validator((input) => z.array(homeArticleSectionSchema).max(12).parse(input))
  .handler(async ({ data: sections }) => {
    const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
    const db = createPublicServerSupabase();
    const now = new Date().toISOString();
    const recent = new Date(Date.now() - 30 * 86400_000).toISOString();
    const lists = await Promise.all(
      sections
        .filter((section) => section.visible)
        .map(async (section) => {
          if (section.source === "manual" && !section.featured.length)
            return { id: section.id, articles: [] };
          let query = db.from("articles").select(selectArticleCard).lte("published_at", now);
          if (section.topic) query = query.eq("topic", section.topic);
          if (section.source === "manual") query = query.in("id", section.featured);
          if (section.source === "trending") query = query.gte("published_at", recent);
          if (section.source === "popular" || section.source === "trending")
            query = query.gt("view_count", 0).order("view_count", { ascending: false });
          const { data, error } = await query
            .order("published_at", { ascending: false })
            .order("id")
            .limit(36);
          if (error && error.code !== "PGRST205")
            throw new Error("Could not load homepage articles.");
          const articles = (data ?? []).map((item) => ({
            ...item,
            appearance: articleSchema.shape.appearance.safeParse(item.appearance).data ?? {},
          }));
          if (section.source === "manual") {
            const order = new Map(section.featured.map((id, index) => [id, index]));
            articles.sort(
              (first, second) => (order.get(first.id) ?? 0) - (order.get(second.id) ?? 0),
            );
          }
          return { id: section.id, articles };
        }),
    );
    return lists;
  });

export const getArticleFn = createServerFn({ method: "GET" })
  .validator((input) =>
    z.object({ slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,139}$/) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
    const [result, defaults] = await Promise.all([
      createPublicServerSupabase()
        .from("articles")
        .select("*")
        .eq("slug", data.slug)
        .lte("published_at", new Date().toISOString())
        .maybeSingle(),
      articleGlobals(),
    ]);
    if (result.error && result.error.code !== "PGRST205") throw new Error(result.error.message);
    const { getRequest } = await import("@tanstack/react-start/server");
    return result.data
      ? { article: articleFromRow(result.data), defaults, origin: new URL(getRequest().url).origin }
      : null;
  });

export const getArticleProducts = createServerFn({ method: "GET" })
  .validator((input) =>
    z
      .array(z.string().regex(/^[a-z0-9-]{1,160}$/))
      .max(100)
      .parse(input),
  )
  .handler(async ({ data: slugs }) => {
    if (!slugs.length) return [];
    const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
    const { data, error } = await createPublicServerSupabase()
      .from("products")
      .select("slug,title,primary_image_url,price_display,merchant_name,affiliate_url")
      .eq("is_published", true)
      .in("slug", slugs);
    if (error) throw new Error("Could not load article products.");
    return data.map(({ affiliate_url, ...product }) => ({
      ...product,
      hasAffiliateLink: isValidAffiliateUrl(affiliate_url),
    }));
  });

export const recordArticleViewFn = createServerFn({ method: "POST" })
  .validator((input) =>
    z.object({ id: z.uuid(), voterKey: z.string().regex(/^sh_[a-z0-9_-]{8,100}$/i) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { visitorHash } = await import("./visitor-hash.server");
    const { getRequest } = await import("@tanstack/react-start/server");
    const request = getRequest() as Request & { cf?: { colo?: string } };
    const trustedNetwork = request.cf?.colo && request.headers.get("cf-connecting-ip");
    const hash = await visitorHash("article-view:" + (trustedNetwork || data.voterKey));
    const result = await getSupabaseAdmin().rpc("record_article_view", {
      p_article_id: data.id,
      p_visitor_hash: hash,
    });
    if (result.error) throw new Error(result.error.message);
    return result.data;
  });

export const articleEditorDataFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => adminPage.extend({ id: z.uuid().optional() }).parse(input ?? {}))
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !admin) return { authorized: false as const };
    const table = context.supabase.from("articles");
    let options = table.select("id,title", { count: "exact" });
    if (data.q) options = options.ilike("title", likeContains(data.q));
    const sort = data.sort === "title" ? "title" : "updated_at";
    const start = (data.page - 1) * data.size;
    const [result, selected, defaults] = await Promise.all([
      options
        .order(sort, { ascending: data.sort !== "default" })
        .order("id")
        .range(start, start + data.size - 1),
      data.id ? table.select("*").eq("id", data.id).maybeSingle() : { data: null, error: null },
      articleGlobals(),
    ]);
    const failure = selected.error ?? result.error;
    if (failure)
      throw new Error(
        failure.code === "PGRST205"
          ? "The article migration has not been applied to this environment."
          : failure.message,
      );
    return {
      authorized: true as const,
      articles: result.data ?? [],
      total: result.count ?? 0,
      selected: selected.data ? articleFromRow(selected.data) : null,
      defaults,
    };
  });

export const saveArticleFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => articleSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !admin) throw new Error("Administrator access required.");
    const { id, blocks, appearance, ...fields } = data;
    if (data.published_at && !blocks.length)
      throw new Error("Add article content before publishing.");
    const row = { ...fields, blocks, appearance };
    const table = context.supabase.from("articles");
    const result = id
      ? await table.update(row).eq("id", id).select().single()
      : await table.insert(row).select().single();
    if (result.error) throw new Error(result.error.message);
    return articleFromRow(result.data);
  });

export const saveArticleGlobalsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => articleGlobalSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !admin) throw new Error("Administrator access required.");
    const result = await context.supabase
      .from("site_settings")
      .upsert({ key: settingKey, value: data, is_public: true });
    if (result.error) throw new Error(result.error.message);
    return data;
  });
