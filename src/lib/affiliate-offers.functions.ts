import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { offerInput } from "./affiliate-offers";

export const getAffiliateOffersAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Administrator access required.");
    const [offers, summary] = await Promise.all([
      context.supabase
        .from("product_retailer_offers")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300),
      context.supabase.rpc("affiliate_click_summary"),
    ]);
    if (offers.error?.code === "PGRST205") return { available: false, offers: [], summary: [] };
    if (offers.error || summary.error) throw new Error("Affiliate management is unavailable.");
    return { available: true, offers: offers.data, summary: summary.data };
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
