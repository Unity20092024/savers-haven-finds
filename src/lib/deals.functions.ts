import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  categoryInputSchema,
  normalizeCardStyle,
  productInputSchema,
  voteInputSchema,
  type CategoryItem,
  type ProductItem,
} from "./deals-logic";

function createPublicServerSupabase() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    throw new Error("Backend configuration missing");
  }
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) {
          new Headers(init.headers).forEach((value, k) => headers.set(k, value));
        }
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function mapCategory(row: Database["public"]["Tables"]["categories"]["Row"]): CategoryItem {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    tagline: row.tagline,
    card_style: normalizeCardStyle(row.card_style),
    sort_order: row.sort_order,
  };
}

function mapProduct(row: Database["public"]["Tables"]["products"]["Row"]): ProductItem {
  return {
    id: row.id,
    category_id: row.category_id,
    title: row.title,
    short_description: row.short_description,
    full_description: row.full_description,
    price_display: row.price_display,
    original_price_display: row.original_price_display,
    badge_text: row.badge_text,
    merchant_name: row.merchant_name,
    affiliate_url: row.affiliate_url,
    primary_image_url: row.primary_image_url,
    gallery_images: row.gallery_images ?? [],
    thumbs_up: row.thumbs_up,
    thumbs_down: row.thumbs_down,
    sort_order: row.sort_order,
    is_published: row.is_published,
    created_at: row.created_at,
  };
}

export const getStorefrontCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createPublicServerSupabase();
  const [catRes, prodRes] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    supabase
      .from("products")
      .select("*")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
  ]);

  if (catRes.error) throw new Error(catRes.error.message);
  if (prodRes.error) throw new Error(prodRes.error.message);

  return {
    categories: (catRes.data ?? []).map(mapCategory),
    products: (prodRes.data ?? []).map(mapProduct),
  };
});

export const getVoterVotesFn = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ voterKey: z.string().trim().min(8).max(128) }).parse(input))
  .handler(async ({ data }) => {
    const supabase = createPublicServerSupabase();
    const { data: rows, error } = await supabase.rpc("get_voter_votes", {
      p_voter_key: data.voterKey,
    });
    if (error) throw new Error(error.message);
    const voteMap: Record<string, "up" | "down"> = {};
    for (const row of rows ?? []) {
      if (row.vote_type === "up" || row.vote_type === "down") {
        voteMap[row.product_id] = row.vote_type;
      }
    }
    return voteMap;
  });

export const castVoteFn = createServerFn({ method: "POST" })
  .inputValidator((input) => voteInputSchema.parse(input))
  .handler(async ({ data }) => {
    const supabase = createPublicServerSupabase();
    const { data: rows, error } = await supabase.rpc("cast_product_vote", {
      p_product_id: data.productId,
      p_voter_key: data.voterKey,
      p_vote_type: data.voteType,
    });
    if (error) throw new Error(error.message);
    const result = rows?.[0];
    if (!result) throw new Error("Vote could not be recorded");
    return {
      productId: data.productId,
      thumbsUp: result.thumbs_up,
      thumbsDown: result.thumbs_down,
      userVote:
        result.user_vote === "up" || result.user_vote === "down" ? result.user_vote : null,
    };
  });

export const getAdminDashboardData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) throw new Error(roleError.message);
    const email = typeof context.claims.email === "string" ? context.claims.email : "";

    if (!isAdmin) {
      return { isAdmin: false, email, categories: [] as CategoryItem[], products: [] as ProductItem[] };
    }

    const [catRes, prodRes] = await Promise.all([
      context.supabase.from("categories").select("*").order("sort_order", { ascending: true }),
      context.supabase
        .from("products")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

    if (catRes.error) throw new Error(catRes.error.message);
    if (prodRes.error) throw new Error(prodRes.error.message);

    return {
      isAdmin: true,
      email,
      categories: (catRes.data ?? []).map(mapCategory),
      products: (prodRes.data ?? []).map(mapProduct),
    };
  });

export const upsertProductFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => productInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Admin access required");

    const payload = {
      category_id: data.category_id,
      title: data.title,
      short_description: data.short_description,
      full_description: data.full_description,
      price_display: data.price_display,
      original_price_display: data.original_price_display || null,
      badge_text: data.badge_text || null,
      merchant_name: data.merchant_name,
      affiliate_url: data.affiliate_url,
      primary_image_url: data.primary_image_url,
      gallery_images: data.gallery_images,
      sort_order: data.sort_order,
      is_published: data.is_published,
    };

    if (data.id) {
      const { data: updated, error } = await context.supabase
        .from("products")
        .update(payload)
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return mapProduct(updated);
    }

    const { data: created, error } = await context.supabase
      .from("products")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapProduct(created);
  });

export const deleteProductFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Admin access required");

    const { error } = await context.supabase.from("products").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deletedId: data.id };
  });

export const upsertCategoryFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => categoryInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Admin access required");

    const payload = {
      name: data.name.toUpperCase(),
      slug: data.slug,
      tagline: data.tagline,
      card_style: data.card_style,
      sort_order: data.sort_order,
    };

    if (data.id) {
      const { data: updated, error } = await context.supabase
        .from("categories")
        .update(payload)
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return mapCategory(updated);
    }

    const { data: created, error } = await context.supabase
      .from("categories")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapCategory(created);
  });

export const deleteCategoryFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Admin access required");

    const { error } = await context.supabase.from("categories").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deletedId: data.id };
  });