import { describe, expect, it } from "vitest";
import {
  activeAnnouncements,
  defaultMarquee,
  isAnnouncementDestination,
  marqueeSchema,
} from "@/lib/marquee";
import { readDesign, sectionDefaults } from "@/lib/editorial";
import { parseCatalogCsv } from "@/lib/catalog-csv.server";

describe("Phase 1 configuration", () => {
  it("activates scheduled announcements and expires them at the end time", () => {
    const startsAt = "2026-12-03T15:00:00.000Z";
    const endsAt = "2026-12-03T19:00:00.000Z";
    const item = { ...defaultMarquee.announcements[0]!, startsAt, endsAt };
    const settings = { ...defaultMarquee, announcements: [item] };
    expect(activeAnnouncements(settings, Date.parse(startsAt) - 1)).toEqual([]);
    expect(activeAnnouncements(settings, Date.parse(startsAt))).toEqual([item]);
    expect(activeAnnouncements(settings, Date.parse(endsAt))).toEqual([]);
    expect(activeAnnouncements({ ...settings, enabled: false }, Date.parse(startsAt))).toEqual([]);
    expect(
      marqueeSchema.safeParse({ ...settings, announcements: [{ ...item, endsAt: startsAt }] })
        .success,
    ).toBe(false);
  });

  it("accepts storefront and HTTPS links while rejecting unsafe links", () => {
    for (const link of ["/", "/featured", "/#deals-wall", "https://example.com/article"])
      expect(isAnnouncementDestination(link)).toBe(true);
    for (const link of [
      "//evil.test",
      "/\\evil.test",
      "javascript:alert(1)",
      "https://a:b@evil.test",
      "http://evil.test",
    ])
      expect(isAnnouncementDestination(link)).toBe(false);
  });

  it("supports absent settings and makes saved featured choices authoritative", () => {
    const section = {
      id: "featured-test",
      section_key: "featured",
      title: "Featured",
      subtitle: "",
      sort_order: 1,
      is_visible: false,
    } as const;
    const fallback = sectionDefaults(section);
    expect(fallback).toMatchObject({ layout: "featured", visible: true });
    expect(
      readDesign({ sections: { featured: { ...fallback, visible: false } }, categories: {} })
        .sections.featured?.visible,
    ).toBe(false);
    expect(readDesign(null)).toEqual({ sections: {}, categories: {}, contactEmail: "" });
  });
});

describe("Catalog CSV", () => {
  const header =
    "title,category_slug,retailer_slug,short_description,full_description,price_display,affiliate_url,primary_image_url";
  const row =
    '"Desk lamp, pink",home,shop,Compact desk lamp,A reading lamp for small desks,$19,https://example.com/buy,https://example.com/photo.jpg';
  const categories = [{ id: "c0a8d000-5196-444e-ac26-6a587d16c601", slug: "home" }];
  const retailers = [{ id: "c0a8d000-5196-444e-ac26-6a587d16c602", slug: "shop", name: "Shop" }];

  it("uses retailer metadata and imports new products as drafts by default", () => {
    const [product] = parseCatalogCsv(`${header}\n${row}`, categories, retailers);
    expect(product).toMatchObject({
      slug: "desk-lamp-pink",
      is_published: false,
      merchant_name: "Shop",
      retailer_id: retailers[0]?.id,
    });
  });

  it("rejects duplicate product slugs and unknown fields", () => {
    expect(() => parseCatalogCsv(`${header}\n${row}\n${row}`, categories, retailers)).toThrow(
      "duplicate product slug",
    );
    expect(() => parseCatalogCsv(`${header},id\n${row},test`, categories, retailers)).toThrow(
      "Unsupported columns",
    );
  });
});
