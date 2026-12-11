import { describe, expect, it } from "vitest";
import {
  CARDS_PER_BLOCK,
  CARDS_PER_ROW,
  buildCategoryBlocks,
  getWinningVote,
  isValidAffiliateUrl,
  productInputSchema,
  type CategoryItem,
  type HomepageSectionItem,
  type ProductItem,
} from "@/lib/deals-logic";
import { planHomepage, sectionDefaults } from "@/lib/editorial";

function makeProduct(id: number, categoryId: string): ProductItem {
  return {
    id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
    slug: "deal-" + id,
    category_id: categoryId,
    retailer_id: null,
    title: `Deal ${id}`,
    short_description: "Short card description for deal.",
    full_description: "Detailed popout description for this affiliate deal.",
    price_display: "$29",
    original_price_display: "$59",
    badge_text: "50% OFF",
    merchant_name: "Partner Store",
    affiliate_url: "https://example.com/deal",
    primary_image_url: "asset:mech-keyboard",
    gallery_images: ["asset:mech-keyboard"],
    thumbs_up: 10,
    thumbs_down: 2,
    view_count: 0,
    click_count: 0,
    is_featured: false,
    is_trending: false,
    is_editors_pick: false,
    promo_starts_at: null,
    promo_ends_at: null,
    sort_order: id,
    is_published: true,
    created_at: "2026-01-01T00:00:00Z",
  };
}

describe("Savers Haven storefront rules", () => {
  it("reserves manual picks while keeping automatically curated sections distinct", () => {
    const featured: HomepageSectionItem = {
      id: "featured",
      section_key: "featured",
      title: "Featured",
      subtitle: "",
      sort_order: 0,
      is_visible: true,
    };
    const trending: HomepageSectionItem = { ...featured, id: "trending", section_key: "trending" };
    const products = Array.from({ length: 6 }, (_, index) => makeProduct(index + 1, "category"));
    const manual = products.slice(0, 2).map(({ id }) => id);
    const sections = planHomepage(
      [featured, trending],
      {
        sections: {
          trending: { ...sectionDefaults(trending), ordering: "manual", featured: manual },
        },
        contactEmail: "",
        categories: {},
      },
      products,
    );

    expect(sections.map(({ items }) => items.map(({ slug }) => slug))).toEqual([
      ["deal-3", "deal-4", "deal-5"],
      ["deal-1", "deal-2"],
    ]);
  });

  it("uses 4 cards per row and switches block style every 8 cards", () => {
    expect(CARDS_PER_ROW).toBe(4);
    expect(CARDS_PER_BLOCK).toBe(8);

    const cat1: CategoryItem = {
      id: "11111111-1111-4111-8111-111111111101",
      name: "TECH STEALS",
      slug: "tech-steals",
      tagline: "Loud tech",
      card_style: "acid-block",
      sort_order: 1,
    };
    const cat2: CategoryItem = {
      id: "11111111-1111-4111-8111-111111111102",
      name: "HOME FINDS",
      slug: "home-finds",
      tagline: "Home deals",
      card_style: "acid-block", // even if same style chosen, consecutive block must differ
      sort_order: 2,
    };

    const products = [
      ...Array.from({ length: 10 }, (_, i) => makeProduct(i + 1, cat1.id)),
      ...Array.from({ length: 4 }, (_, i) => makeProduct(i + 11, cat2.id)),
    ];

    const blocks = buildCategoryBlocks([cat1, cat2], products);
    expect(blocks).toHaveLength(3);
    expect(blocks[0]?.products).toHaveLength(8);
    expect(blocks[1]?.products).toHaveLength(2);
    expect(blocks[2]?.products).toHaveLength(4);
    expect(blocks[0]?.cardStyle).not.toBe(blocks[1]?.cardStyle);
    expect(blocks[1]?.cardStyle).not.toBe(blocks[2]?.cardStyle);
  });

  it("identifies which thumb vote count is higher", () => {
    expect(getWinningVote(42, 10)).toBe("up");
    expect(getWinningVote(5, 19)).toBe("down");
    expect(getWinningVote(7, 7)).toBe("tie");
  });

  it("validates affiliate URLs and product uploads strictly", () => {
    expect(isValidAffiliateUrl("https://amazon.com/dp/B001")).toBe(true);
    expect(isValidAffiliateUrl("javascript:alert(1)")).toBe(false);
    expect(isValidAffiliateUrl("")).toBe(false);

    const bad = productInputSchema.safeParse({
      category_id: "11111111-1111-4111-8111-111111111101",
      title: "X",
      short_description: "Too",
      full_description: "Too",
      price_display: "$10",
      merchant_name: "Store",
      affiliate_url: "not-a-url",
      primary_image_url: "",
    });
    expect(bad.success).toBe(false);

    const good = productInputSchema.safeParse({
      category_id: "11111111-1111-4111-8111-111111111101",
      title: "KeyPulse 65%",
      short_description: "Hot-swappable tactile keyboard.",
      full_description: "Full mechanical keyboard with PBT keycaps and tri-mode wireless.",
      price_display: "$49",
      merchant_name: "Amazon Deal",
      affiliate_url: "https://www.amazon.com/dp/B001",
      primary_image_url: "storage:products/abc.jpg",
      gallery_images: ["storage:products/abc.jpg"],
    });
    expect(good.success).toBe(true);
  });
});
