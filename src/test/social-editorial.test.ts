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
