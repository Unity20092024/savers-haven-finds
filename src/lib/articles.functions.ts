import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tables } from "@/integrations/supabase/types";
import { articleSchema, readArticleGlobals, articleGlobalSchema, type Article } from "./articles";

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
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
    const start = (data.page - 1) * data.limit;
    const [result, defaults] = await Promise.all([
      createPublicServerSupabase()
        .from("articles")
        .select(selectArticleCard, { count: "exact" })
        .not("published_at", "is", null)
        .lte("published_at", new Date().toISOString())
        .order("published_at", { ascending: false })
        .order("id")
        .range(start, start + data.limit - 1),
      articleGlobals(),
    ]);
    if (result.error && result.error.code !== "PGRST205") throw new Error(result.error.message);
    return { articles: result.data ?? [], total: result.count ?? 0, defaults };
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
    return result.data ? { article: articleFromRow(result.data), defaults } : null;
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
  .handler(async ({ context }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !admin) return { authorized: false as const };
    const [result, defaults] = await Promise.all([
      context.supabase
        .from("articles")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(100),
      articleGlobals(),
    ]);
    if (result.error)
      throw new Error(
        result.error.code === "PGRST205"
          ? "The article migration has not been applied to this environment."
          : result.error.message,
      );
    return { authorized: true as const, articles: result.data.map(articleFromRow), defaults };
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
