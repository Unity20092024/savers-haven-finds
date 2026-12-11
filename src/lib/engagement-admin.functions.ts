import { adminPage, likeContains } from "./admin-pagination";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const period = z.iso.date();
const actionSchema = z.object({
  subject_kind: z.enum(["product", "article"]),
  subject_id: z.uuid(),
  metric: z.enum(["views", "upvotes", "downvotes", "comments", "saves"]),
  window_start: period,
  window_end: period,
  total: z.number().int().min(0).max(2_147_483_647),
  evidence: z.string().trim().min(5).max(600),
  reason: z.string().trim().min(5).max(600),
  supersedes_id: z.uuid().nullable(),
});

export const engagementAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    adminPage.extend({ historyPage: z.number().int().min(1).max(1000000) }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const db = context.supabase;
    const { data: admin, error } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !admin) return { authorized: false as const };
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    let productQuery = db.from("products").select("id,title", { count: "exact" });
    let articleQuery = db.from("articles").select("id,title,view_count", { count: "exact" });
    if (data.q) {
      productQuery = productQuery.ilike("title", likeContains(data.q));
      articleQuery = articleQuery.ilike("title", likeContains(data.q));
    }
    const start = (data.page - 1) * data.size;
    const historyStart = (data.historyPage - 1) * 25;
    const column = data.sort === "oldest" ? "created_at" : "title";
    const [products, articles, history] = await Promise.all([
      productQuery
        .order(column)
        .order("id")
        .range(start, start + data.size - 1),
      articleQuery
        .order(column)
        .order("id")
        .range(start, start + data.size - 1),
      db
        .from("historical_engagement_entries")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id")
        .range(historyStart, historyStart + 24),
    ]);
    const productIds = products.data?.map(({ id }) => id) ?? [];
    const historyIds = history.data?.map(({ id }) => id) ?? [];
    const [totals, corrections] = await Promise.all([
      productIds.length
        ? getSupabaseAdmin().rpc("get_recorded_product_engagement").in("product_id", productIds)
        : { data: [], error: null },
      historyIds.length
        ? db
            .from("historical_engagement_entries")
            .select("supersedes_id")
            .in("supersedes_id", historyIds)
        : { data: [], error: null },
    ]);
    const failure = [
      products.error,
      articles.error,
      totals.error,
      history.error,
      corrections.error,
    ].find(Boolean);
    if (failure) throw new Error(failure.message);
    return {
      authorized: true as const,
      products: products.data ?? [],
      articles: articles.data ?? [],
      totals: totals.data ?? [],
      history: history.data ?? [],
      historyTotal: history.count ?? 0,
      superseded: corrections.data?.map((row) => row.supersedes_id) ?? [],
      subjectTotal: Math.max(products.count ?? 0, articles.count ?? 0),
    };
  });

export const addHistoricalEngagement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => actionSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !admin) throw new Error("Administrator access required.");
    if (
      data.window_start > data.window_end ||
      data.window_end > new Date().toISOString().slice(0, 10)
    )
      throw new Error("Select a valid historical period ending today or earlier.");
    if (!data.supersedes_id) {
      const { data: existing, error: lookup } = await context.supabase
        .from("historical_engagement_entries")
        .select("id")
        .eq("subject_kind", data.subject_kind)
        .eq("subject_id", data.subject_id)
        .eq("metric", data.metric)
        .eq("window_start", data.window_start)
        .eq("window_end", data.window_end)
        .limit(1);
      if (lookup) throw new Error(lookup.message);
      if (existing?.length)
        throw new Error("This metric and period already exist. Correct the existing entry.");
    }
    const result = await context.supabase
      .from("historical_engagement_entries")
      .insert(data)
      .select("id")
      .single();
    if (result.error) throw new Error(result.error.message);
    return result.data;
  });

export type HistoricalEngagementInput = z.infer<typeof actionSchema>;
