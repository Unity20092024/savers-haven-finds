import { adminPage, likeContains } from "./admin-pagination";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
import { cardAppearanceSchema } from "./card-appearance";
import { homepageDesignSchema, readDesign } from "./editorial";
import { defaultRanking } from "./engagement";
import { defaultMarquee, marqueeSchema, readMarquee } from "./marquee";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  categoryInputSchema,
  HOMEPAGE_SECTION_KEYS,
  homepageSectionsUpdateSchema,
  normalizeCardStyle,
  productInputSchema,
  retailerInputSchema,
  slugifyProduct,
  voteInputSchema,
  type CategoryItem,
  type HomepageSectionItem,
  type HomepageSectionKey,
  type PriceHistoryEntry,
  type ProductItem,
  type RetailerItem,
} from "./deals-logic";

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
    slug: row.slug,
    category_id: row.category_id,
    retailer_id: row.retailer_id,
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
    view_count: row.view_count,
    click_count: row.click_count,
    is_featured: row.is_featured,
    is_trending: row.is_trending,
    is_editors_pick: row.is_editors_pick,
    promo_starts_at: row.promo_starts_at,
    promo_ends_at: row.promo_ends_at,
    sort_order: row.sort_order,
    is_published: row.is_published,
    created_at: row.created_at,
  };
}

const PUBLIC_RETAILER_FIELDS =
  "id,name,slug,website_url,affiliate_program,is_active,created_at,updated_at";

type RecordedVotes =
  Database["public"]["Functions"]["get_recorded_product_vote_counts"]["Returns"][number];

async function recordedVotes(productId?: string, productIds?: string[]) {
  if (productIds?.length === 0) return new Map<string, RecordedVotes>();
  const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin = getSupabaseAdmin();
  const aggregates = admin.rpc(
    "get_recorded_product_vote_counts",
    productId ? { p_product_id: productId } : {},
  );
  const { data, error } = await (productIds ? aggregates.in("product_id", productIds) : aggregates);
  if (!error) return new Map(data.map((row) => [row.product_id, row]));
  if (error.code !== "PGRST202") throw new Error(error.message);

  // Staging can still be on Phase 0. Count individual rows instead of using imported counters.
  const totals = new Map<string, RecordedVotes>();
  let cursor: string | undefined;
  for (;;) {
    let query = admin
      .from("product_votes")
      .select("id,product_id,vote_type")
      .order("id")
      .limit(500);
    if (productId) query = query.eq("product_id", productId);
    if (productIds) query = query.in("product_id", productIds);
    if (cursor) query = query.gt("id", cursor);
    const result = await query;
    if (result.error) throw new Error(result.error.message);
    for (const row of result.data) {
      const count = totals.get(row.product_id) ?? {
        product_id: row.product_id,
        thumbs_up: 0,
        thumbs_down: 0,
      };
      if (row.vote_type === "up") count.thumbs_up++;
      if (row.vote_type === "down") count.thumbs_down++;
      totals.set(row.product_id, count);
    }
    if (result.data.length < 500) return totals;
    cursor = result.data.at(-1)?.id;
  }
}

async function recentEngagement(design: ReturnType<typeof readDesign>, ids?: string[]) {
  if (ids?.length === 0) return new Map();
  const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
  const aggregates = getSupabaseAdmin().rpc("get_recent_product_engagement", {
    p_days: (design.ranking ?? defaultRanking).days,
  });
  const { data, error } = await (ids ? aggregates.in("product_id", ids) : aggregates);
  if (error && error.code !== "PGRST202") throw new Error(error.message);
  return new Map((data ?? []).map((row) => [row.product_id, row]));
}

function publicProduct(row: Parameters<typeof mapProduct>[0], votes?: RecordedVotes): ProductItem {
  return {
    ...mapProduct(row),
    thumbs_up: votes?.thumbs_up ?? 0,
    thumbs_down: votes?.thumbs_down ?? 0,
    original_price_display: null,
    badge_text: null,
  };
}

function mapRetailer(
  row: Omit<Database["public"]["Tables"]["retailers"]["Row"], "notes"> & { notes?: string },
): RetailerItem {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    website_url: row.website_url,
    affiliate_program: row.affiliate_program,
    notes: row.notes ?? "",
    is_active: row.is_active,
    created_at: row.created_at,
  };
}

function mapSection(
  row: Database["public"]["Tables"]["homepage_sections"]["Row"],
): HomepageSectionItem {
  const key = (HOMEPAGE_SECTION_KEYS as readonly string[]).includes(row.section_key)
    ? (row.section_key as HomepageSectionKey)
    : "category_blocks";
  return {
    id: row.id,
    section_key: key,
    title: row.title,
    subtitle: row.subtitle,
    is_visible: row.is_visible,
    sort_order: row.sort_order,
  };
}

export const getStorefrontCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
  const supabase = createPublicServerSupabase();
  const [catRes, prodRes, retRes, secRes, votes, designResult] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    supabase
      .from("products")
      .select("*")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("retailers")
      .select(PUBLIC_RETAILER_FIELDS)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase.from("homepage_sections").select("*").order("sort_order", { ascending: true }),
    recordedVotes(),
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", "homepage_design")
      .eq("is_public", true)
      .maybeSingle(),
  ]);

  if (catRes.error) throw new Error(catRes.error.message);
  if (prodRes.error) throw new Error(prodRes.error.message);
  if (retRes.error) throw new Error(retRes.error.message);
  if (secRes.error) throw new Error(secRes.error.message);

  if (designResult.error) throw new Error(designResult.error.message);
  const design = readDesign(designResult.data?.value);
  const products = prodRes.data ?? [];
  const batches = Array.from({ length: Math.ceil(products.length / 100) }, (_, index) =>
    products.slice(index * 100, (index + 1) * 100).map((row) => row.id),
  );
  const [comments, recent] = await Promise.all([
    Promise.all(
      batches.map((ids) => supabase.rpc("community_comment_counts", { p_product_ids: ids })),
    ),
    recentEngagement(design),
  ]);
  for (const result of comments) {
    if (result.error && result.error.code !== "PGRST202") throw new Error(result.error.message);
  }
  const commentCounts = new Map(
    comments.flatMap((result) =>
      (result.data ?? []).map((row) => [row.product_id, row.total] as const),
    ),
  );

  return {
    design,
    categories: (catRes.data ?? []).map(mapCategory),
    products: products.map((row): ProductItem => ({
      ...publicProduct(row, votes.get(row.id)),
      ...(recent.has(row.id) ? { recent_engagement: recent.get(row.id)! } : {}),
      ...(comments.some(({ error }) => error?.code === "PGRST202")
        ? {}
        : { comment_count: commentCounts.get(row.id) ?? 0 }),
    })),
    retailers: (retRes.data ?? []).map(mapRetailer),
    homepageSections: (secRes.data ?? []).map(mapSection),
  };
});

export const getProductBySlugFn = createServerFn({ method: "GET" })
  .validator((input) => z.object({ slug: z.string().trim().min(1).max(160) }).parse(input))
  .handler(async ({ data }) => {
    const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
    const supabase = createPublicServerSupabase();
    const { data: prodRow, error: prodErr } = await supabase
      .from("products")
      .select("*")
      .eq("slug", data.slug)
      .eq("is_published", true)
      .maybeSingle();

    if (prodErr) throw new Error(prodErr.message);
    if (!prodRow) return null;

    const [catRes, retRes, relatedRes, historyRes, votes, designResult] = await Promise.all([
      supabase.from("categories").select("*").eq("id", prodRow.category_id).maybeSingle(),
      prodRow.retailer_id
        ? supabase
            .from("retailers")
            .select(PUBLIC_RETAILER_FIELDS)
            .eq("id", prodRow.retailer_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from("products")
        .select("*")
        .eq("category_id", prodRow.category_id)
        .eq("is_published", true)
        .neq("id", prodRow.id)
        .order("sort_order", { ascending: true })
        .limit(4),
      supabase
        .from("product_price_history")
        .select("id, price_display, original_price_display, price_cents, recorded_at")
        .eq("product_id", prodRow.id)
        .order("recorded_at", { ascending: true }),
      recordedVotes(),
      supabase
        .from("site_settings")
        .select("value")
        .eq("key", "homepage_design")
        .eq("is_public", true)
        .maybeSingle(),
    ]);

    if (catRes.error) throw new Error(catRes.error.message);
    if (relatedRes.error) throw new Error(relatedRes.error.message);
    if (historyRes.error) throw new Error(historyRes.error.message);

    const priceHistory: PriceHistoryEntry[] = (historyRes.data ?? []).map((h) => ({
      id: h.id,
      price_display: h.price_display,
      original_price_display: h.original_price_display,
      price_cents: h.price_cents,
      recorded_at: h.recorded_at,
    }));

    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: offers, error: offerError } = await getSupabaseAdmin()
      .from("product_retailer_offers")
      .select("id,price_display,retailers!inner(name,is_active)")
      .eq("product_id", prodRow.id)
      .eq("is_active", true)
      .eq("retailers.is_active", true)
      .order("created_at")
      .limit(20);
    if (offerError && offerError.code !== "PGRST205" && offerError.code !== "42P01")
      throw new Error("Could not load retailer offers.");
    const { getRequest } = await import("@tanstack/react-start/server");
    return {
      origin: new URL(getRequest().url).origin,
      offers: (offers ?? []).map(({ id, price_display, retailers }) => ({
        id,
        price: price_display,
        retailer: retailers.name,
      })),
      product: publicProduct(prodRow, votes.get(prodRow.id)),
      design: readDesign(designResult.data?.value),
      category: catRes.data ? mapCategory(catRes.data) : null,
      retailer: retRes.data ? mapRetailer(retRes.data) : null,
      relatedProducts: (relatedRes.data ?? []).map((row) => publicProduct(row, votes.get(row.id))),
      priceHistory,
    };
  });

export const recordProductViewFn = createServerFn({ method: "POST" })
  .validator((input) =>
    z
      .object({
        productId: z.string().uuid(),
        voterKey: z.string().trim().min(8).max(128),
        referrer: z.string().max(500).optional(),
        sourceTag: z.string().max(64).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supabase = getSupabaseAdmin();
    const { data: viewCount, error } = await supabase.rpc("record_product_view", {
      p_product_id: data.productId,
      p_voter_key: data.voterKey,
      ...(data.referrer ? { p_referrer: data.referrer } : {}),
      ...(data.sourceTag ? { p_source_tag: data.sourceTag } : {}),
    });
    if (error) throw new Error(error.message);
    return { viewCount: typeof viewCount === "number" ? viewCount : 0 };
  });

export const getPublicSiteSettingsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
  const supabase = createPublicServerSupabase();
  const { data, error } = await supabase
    .from("site_settings")
    .select("key, value")
    .eq("is_public", true);
  if (error) throw new Error(error.message);
  const map: Record<string, Json> = {};
  for (const row of data ?? []) {
    map[row.key] = row.value;
  }
  return map;
});

export const saveMarqueeFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => marqueeSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) throw new Error(roleError.message);
    if (!isAdmin) throw new Error("Administrator access required.");
    const { error } = await context.supabase.from("site_settings").upsert({
      key: "announcement_marquee",
      value: data,
      is_public: true,
    });
    if (error) throw new Error(error.message);
    return data;
  });

export const saveProductAppearanceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ id: z.uuid(), appearance: cardAppearanceSchema }).parse(input))
  .handler(async ({ context, data }) => {
    const db = context.supabase;
    const permission = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (permission.error || !permission.data) throw new Error("Administrator access required.");
    const exists = await db.from("products").select("id").eq("id", data.id).maybeSingle();
    if (exists.error || !exists.data) throw new Error("Save the product first.");
    const loaded = await db
      .from("site_settings")
      .select("value")
      .eq("key", "homepage_design")
      .maybeSingle();
    if (loaded.error) throw new Error(loaded.error.message);
    const design = readDesign(loaded.data?.value);
    const value = {
      ...design,
      productAppearance: { ...design.productAppearance, [data.id]: data.appearance },
    };
    const result = loaded.data
      ? await db
          .from("site_settings")
          .update({ value })
          .eq("key", "homepage_design")
          .eq("value", JSON.stringify(loaded.data.value))
          .select("key")
          .maybeSingle()
      : await db
          .from("site_settings")
          .insert({ key: "homepage_design", value, is_public: true })
          .select("key")
          .single();
    if (result.error || !result.data)
      throw new Error("Homepage settings changed. Reload and retry the appearance save.");
    return data.appearance;
  });

export const saveHomepageDesignFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => homepageDesignSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) throw new Error(roleError.message);
    if (!isAdmin) throw new Error("Administrator access required.");
    const { error } = await context.supabase.from("site_settings").upsert({
      key: "homepage_design",
      value: data,
      is_public: true,
    });
    if (error) throw new Error(error.message);
    return data;
  });

async function memberVoteClient() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const token = /^Bearer ([^\s,]+)$/.exec(getRequest().headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
  return createPublicServerSupabase(token);
}

export const getVoterVotesFn = createServerFn({ method: "POST" })
  .validator((input) => z.object({ voterKey: z.string().trim().min(8).max(128) }).parse(input))
  .handler(async ({ data }) => {
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.voterKey.toLowerCase().startsWith("member:")) throw new Error("Invalid voter key");
    const member = await memberVoteClient();
    const { data: rows, error } = member
      ? await member.rpc("member_vote_history")
      : await getSupabaseAdmin().rpc("get_voter_votes", { p_voter_key: data.voterKey });
    if (error) throw new Error(error.message);
    const voteMap: Record<string, "up" | "down"> = {};
    for (const row of rows ?? []) {
      if (row.vote_type === "up" || row.vote_type === "down") {
        voteMap[row.product_id] = row.vote_type;
      }
    }
    return voteMap;
  });

async function guestNetworkKey() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const request = getRequest() as Request & { cf?: { colo?: string } };
  const address = request.cf?.colo && request.headers.get("cf-connecting-ip");
  if (!address || !/^[a-f0-9:.]{3,45}$/i.test(address)) return undefined;
  const { visitorHash } = await import("./visitor-hash.server");
  return visitorHash("guest-vote:" + address);
}

export const castVoteFn = createServerFn({ method: "POST" })
  .validator((input) => voteInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.voterKey.toLowerCase().startsWith("member:")) throw new Error("Invalid voter key");
    const member = await memberVoteClient();
    const args = { p_product_id: data.productId, p_vote_type: data.voteType };
    const admin = getSupabaseAdmin();
    const guestArgs = { ...args, p_voter_key: data.voterKey };
    const network = member ? undefined : await guestNetworkKey();
    let response = member
      ? await member.rpc("cast_member_product_vote", args)
      : await admin.rpc("cast_guest_storefront_vote", {
          ...guestArgs,
          ...(network ? { p_network_key: network } : {}),
        });
    if (!member && response.error?.code === "PGRST202")
      response = await admin.rpc("cast_recorded_product_vote", guestArgs);
    if (!member && response.error?.code === "PGRST202") {
      const legacy = await admin.rpc("cast_product_vote", guestArgs);
      if (legacy.error) throw new Error(legacy.error.message);
      const counts = (await recordedVotes(data.productId)).get(data.productId);
      const userVote = legacy.data[0]?.user_vote;
      return {
        productId: data.productId,
        thumbsUp: counts?.thumbs_up ?? 0,
        thumbsDown: counts?.thumbs_down ?? 0,
        userVote: userVote === "up" || userVote === "down" ? userVote : null,
      };
    }
    if (response.error?.code === "PGRST202")
      throw new Error("Member voting is awaiting the database upgrade.");
    if (response.error) throw new Error(response.error.message);
    const result = response.data?.[0];
    if (!result) throw new Error("Vote could not be recorded");
    return {
      productId: data.productId,
      thumbsUp: result.thumbs_up,
      thumbsDown: result.thumbs_down,
      userVote: result.user_vote === "up" || result.user_vote === "down" ? result.user_vote : null,
    };
  });

export const previewRankingFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ days: z.number().int().min(1).max(90) }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !admin) throw new Error("Administrator access required.");
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await getSupabaseAdmin().rpc("get_recent_product_engagement", {
      p_days: data.days,
    });
    if (result.error) throw new Error(result.error.message);
    return { days: data.days, rows: result.data };
  });

export const getAdminCategoriesPage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => adminPage.parse(input))
  .handler(async ({ context, data }) => {
    const db = context.supabase;
    const permission = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (permission.error || !permission.data) throw new Error("Administrator access required.");
    let query = db.from("categories").select("*", { count: "exact" });
    if (data.q) query = query.ilike("name", likeContains(data.q));
    const ordering =
      data.sort === "title" ? "name" : data.sort === "oldest" ? "created_at" : "sort_order";
    const start = (data.page - 1) * data.size;
    const result = await query
      .order(ordering)
      .order("id")
      .range(start, start + data.size - 1);
    if (result.error) throw new Error("Could not load categories.");
    return { categories: result.data.map(mapCategory), total: result.count ?? 0 };
  });

export const getAdminDashboardData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => adminPage.parse(input ?? {}))
  .handler(async ({ context, data }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) throw new Error(roleError.message);
    const { email } = context;

    if (!isAdmin) {
      return {
        isAdmin: false,
        email,
        categories: [] as CategoryItem[],
        products: [] as ProductItem[],
        productTotal: 0,
        retailers: [] as RetailerItem[],
        homepageSections: [] as HomepageSectionItem[],
        marquee: defaultMarquee,
        design: readDesign(null),
      };
    }

    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    let products = context.supabase.from("products").select("*", { count: "exact" });
    if (data.q) products = products.ilike("title", likeContains(data.q));
    if (data.sort === "default")
      products = products.order("sort_order").order("created_at", { ascending: false });
    if (data.sort === "title") products = products.order("title");
    if (data.sort === "oldest") products = products.order("created_at");
    const start = (data.page - 1) * data.size;
    const [catRes, prodRes, retRes, secRes, editorRes] = await Promise.all([
      context.supabase.from("categories").select("*").order("sort_order", { ascending: true }),
      products.order("id").range(start, start + data.size - 1),
      getSupabaseAdmin().from("retailers").select("*").order("name", { ascending: true }),
      context.supabase
        .from("homepage_sections")
        .select("*")
        .order("sort_order", { ascending: true }),
      context.supabase
        .from("site_settings")
        .select("key,value")
        .in("key", ["announcement_marquee", "homepage_design"]),
    ]);

    if (editorRes.error) throw new Error(editorRes.error.message);
    if (catRes.error) throw new Error(catRes.error.message);
    if (prodRes.error) throw new Error(prodRes.error.message);
    if (retRes.error) throw new Error(retRes.error.message);
    if (secRes.error) throw new Error(secRes.error.message);

    const homepageDesign = readDesign(
      editorRes.data?.find(({ key }) => key === "homepage_design")?.value,
    );
    const pageIds = (prodRes.data ?? []).map((product) => product.id);
    const [recent, recorded] = await Promise.all([
      recentEngagement(homepageDesign, pageIds),
      recordedVotes(undefined, pageIds),
    ]);

    return {
      isAdmin: true,
      email,
      productTotal: prodRes.count ?? 0,
      categories: (catRes.data ?? []).map(mapCategory),
      products: (prodRes.data ?? []).map((row): ProductItem => ({
        ...mapProduct(row),
        affiliate_program_id: row.affiliate_program_id ?? null,
        thumbs_up: recorded.get(row.id)?.thumbs_up ?? 0,
        thumbs_down: recorded.get(row.id)?.thumbs_down ?? 0,
        ...(recent.has(row.id) ? { recent_engagement: recent.get(row.id)! } : {}),
      })),
      retailers: (retRes.data ?? []).map(mapRetailer),
      homepageSections: (secRes.data ?? []).map(mapSection),
      marquee: readMarquee(
        editorRes.data?.find(({ key }) => key === "announcement_marquee")?.value,
      ),
      design: homepageDesign,
    };
  });

export const upsertProductFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => productInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Admin access required");

    const computedSlug =
      data.slug && data.slug.length > 0
        ? data.slug
        : `${slugifyProduct(data.title)}-${Math.random().toString(36).slice(2, 6)}`;

    const payload = {
      category_id: data.category_id,
      retailer_id: data.retailer_id || null,
      ...(data.affiliate_program_id !== undefined
        ? { affiliate_program_id: data.affiliate_program_id }
        : {}),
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
      is_featured: data.is_featured,
      is_trending: data.is_trending,
      is_editors_pick: data.is_editors_pick,
      promo_starts_at: data.promo_starts_at || null,
      promo_ends_at: data.promo_ends_at || null,
    };

    if (data.id) {
      const updatePayload =
        data.slug && data.slug.length > 0 ? { ...payload, slug: data.slug } : payload;
      const { data: updated, error } = await context.supabase
        .from("products")
        .update(updatePayload)
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return mapProduct(updated);
    }

    const { data: created, error } = await context.supabase
      .from("products")
      .insert({ ...payload, slug: computedSlug })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapProduct(created);
  });

export const deleteProductFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ id: z.string().uuid() }).parse(input))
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
  .validator((input) => categoryInputSchema.parse(input))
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
  .validator((input) => z.object({ id: z.string().uuid() }).parse(input))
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

export const upsertRetailerFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => retailerInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Admin access required");

    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = getSupabaseAdmin();
    const payload = {
      name: data.name,
      slug: data.slug,
      website_url: data.website_url && data.website_url.length > 0 ? data.website_url : null,
      affiliate_program: data.affiliate_program,
      notes: data.notes,
      is_active: data.is_active,
    };

    if (data.id) {
      const { data: updated, error } = await db
        .from("retailers")
        .update(payload)
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return mapRetailer(updated);
    }

    const { data: created, error } = await db
      .from("retailers")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapRetailer(created);
  });

export const deleteRetailerFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Admin access required");

    const { error } = await context.supabase.from("retailers").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deletedId: data.id };
  });

export const saveHomepageSectionsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => homepageSectionsUpdateSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: Admin access required");

    for (const item of data) {
      const { error } = await context.supabase
        .from("homepage_sections")
        .update({
          title: item.title,
          subtitle: item.subtitle,
          is_visible: item.is_visible,
          sort_order: item.sort_order,
        })
        .eq("id", item.id);
      if (error) throw new Error(error.message);
    }

    const { data: refreshed, error } = await context.supabase
      .from("homepage_sections")
      .select("*")
      .order("sort_order", { ascending: true });
    if (error) throw new Error(error.message);
    return (refreshed ?? []).map(mapSection);
  });

export const importCatalogCsvFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ csv: z.string().min(1).max(500_000) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) throw new Error(roleError.message);
    if (!isAdmin) throw new Error("Administrator access required.");
    const [categories, retailers] = await Promise.all([
      context.supabase.from("categories").select("id,slug"),
      context.supabase.from("retailers").select("id,slug,name"),
    ]);
    if (categories.error || retailers.error)
      throw new Error("Could not load category and retailer information.");
    const { parseCatalogCsv } = await import("./catalog-csv.server");
    const rows = parseCatalogCsv(data.csv, categories.data, retailers.data);
    const { error } = await context.supabase.from("products").insert(rows);
    if (error?.code === "23505")
      throw new Error("A product slug already exists. No products were imported.");
    if (error) throw new Error(error.message);
    return rows.length;
  });
