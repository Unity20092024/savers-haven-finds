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
  .handler(async ({ context }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !admin) return { authorized: false as const };
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [products, articles, totals, history] = await Promise.all([
      context.supabase.from("products").select("id,title").order("title"),
      context.supabase.from("articles").select("id,title,view_count").order("title"),
      getSupabaseAdmin().rpc("get_recorded_product_engagement"),
      context.supabase
        .from("historical_engagement_entries")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    const failure = [products.error, articles.error, totals.error, history.error].find(Boolean);
    if (failure) throw new Error(failure.message);
    return {
      authorized: true as const,
      products: products.data ?? [],
      articles: articles.data ?? [],
      totals: totals.data ?? [],
      history: history.data ?? [],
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
