import { describe, expect, it } from "vitest";
import { isActiveAd, newAdPlacement } from "@/lib/homepage-editorial";
import { socialCopy, socialHead, socialMetadataSchema } from "@/lib/social-metadata";

describe("social metadata", () => {
  it("returns a single direct, canonical product URL and absolute image URL", () => {
    const result = socialHead({
      origin: "https://staging.example",
      path: "/deals/power-bank",
      type: "product",
      title: "Transparent Power Bank",
      description: "A compact charging accessory.",
      image: "/assets/power-bank.jpg",
      imageAlt: "Transparent Power Bank",
      size: { width: 816, height: 816 },
    });
    expect(result.links).toEqual([
      { rel: "canonical", href: "https://staging.example/deals/power-bank" },
    ]);
    expect(result.meta.find(({ property }) => property === "og:image")?.content).toBe(
      "https://staging.example/assets/power-bank.jpg",
    );
  });

  it("resolves protected article media while preserving the X replacement and alt text", () => {
    const image = "storage:products/article-media/sha256-" + "7".repeat(64) + ".jpg";
    const settings = socialMetadataSchema.parse({
      image,
      crop: "bottom",
      x: { image: "https://example.test/x-card.jpg", imageAlt: "X replacement" },
    });
    const result = socialHead({
      origin: "https://staging.example",
      path: "/articles/finding",
      type: "article",
      title: "Title",
      description: "Intro",
      image,
      imageAlt: "Default alt",
      settings,
    });
    expect(result.meta).toContainEqual({
      property: "og:image",
      content: "https://staging.example/api/public/media/" + image.slice(8),
    });
    expect(result.meta).toContainEqual({
      name: "twitter:image",
      content: "https://example.test/x-card.jpg",
    });
    expect(result.meta).toContainEqual({ name: "twitter:image:alt", content: "X replacement" });
    expect(socialMetadataSchema.safeParse({ image: "storage:products/private.jpg" }).success).toBe(
      false,
    );
  });

  it("restores the automatic headline and rejects unsafe overrides", () => {
    expect(socialCopy("Article", "", "", { title: "Override", automatic: false }).title).toBe(
      "Override",
    );
    expect(socialCopy("Article", "", "", { title: "Override" })).toEqual({
      title: "Article",
      description: "Article",
      image: "",
    });
    expect(socialMetadataSchema.safeParse({ image: "javascript:alert(1)" }).success).toBe(false);
    expect(
      socialMetadataSchema.safeParse({ image: "https://user:pass@example.com/photo.jpg" }).success,
    ).toBe(false);
  });
});

describe("advertising availability", () => {
  it("requires configuration and respects the start and expiration boundaries", () => {
    const ad = {
      ...newAdPlacement("fixture"),
      label: "Example affiliate banner",
      image: "https://example.com/banner.jpg",
      destination: "/deals",
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2026-12-02T00:00:00.000Z",
      enabled: true,
    };
    expect(isActiveAd(ad, "2026-11-30T23:59:59.999Z")).toBe(false);
    expect(isActiveAd(ad, ad.startsAt)).toBe(true);
    expect(isActiveAd(ad, ad.endsAt)).toBe(false);
    expect(isActiveAd({ ...ad, image: "" }, ad.startsAt)).toBe(false);
    expect(isActiveAd({ ...ad, type: "adsense" }, ad.startsAt)).toBe(false);
  });
});
