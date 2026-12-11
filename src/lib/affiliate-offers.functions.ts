import { adminPage, likeContains } from "./admin-pagination";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { offerInput } from "./affiliate-offers";

export const getAffiliateOffersAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => adminPage.parse(input ?? {}))
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Administrator access required.");
    let page = context.supabase
      .from("product_retailer_offers")
      .select("*,products!inner(title)", { count: "exact" });
    if (data.q) page = page.ilike("products.title", likeContains(data.q));
    const start = (data.page - 1) * data.size;
    const [offers, summary] = await Promise.all([
      (data.sort === "title"
        ? page.order("products(title)")
        : page.order("created_at", { ascending: data.sort === "oldest" })
      )
        .order("id")
        .range(start, start + data.size - 1),
      context.supabase.rpc("affiliate_click_summary"),
    ]);
    if (offers.error?.code === "PGRST205")
      return { available: false as const, offers: [], summary: [], total: 0 };
    if (offers.error || summary.error) throw new Error("Affiliate management is unavailable.");
    return {
      available: true as const,
      offers: offers.data,
      summary: summary.data,
      total: offers.count ?? 0,
    };
  });

export const saveAffiliateOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => offerInput.parse(input))
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Administrator access required.");
    const { affiliate_program_id, ...fields } = data;
    const row = {
      ...fields,
      ...(affiliate_program_id !== undefined ? { affiliate_program_id } : {}),
    };
    const { error } = await context.supabase.from("product_retailer_offers").upsert(row, {
      onConflict: "product_id,retailer_id",
    });
    if (error) throw new Error("Could not save the retailer offer.");
  });
