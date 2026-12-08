import { describe, expect, it } from "vitest";
import { applyAppearance, articleSchema } from "@/lib/articles";
import { hotHomepageSection, sectionDefaults, sectionPaint } from "@/lib/editorial";
import { socialHead, socialMetadataSchema } from "@/lib/social-metadata";

const draft = {
  title: "A real finding",
  slug: "finding",
  excerpt: "",
  topic: "",
  image_url: "",
  image_alt: "",
  author_name: "Editor",
  author_avatar_url: "",
  appearance: { viewIcon: "none" },
  published_at: null,
};

describe("editorial studio boundaries", () => {
  it("accepts safe structured content and rejects executable media", () => {
    expect(
      articleSchema.safeParse({
        ...draft,
        blocks: [
          { kind: "heading", text: "What to know", level: "4" },
          { kind: "video", provider: "youtube", videoId: "abcdefghijk", caption: "Demo" },
          {
            kind: "table",
            rows: [
              ["Name", "Price"],
              ["Lamp", "12"],
            ],
          },
        ],
      }).success,
    ).toBe(true);
    expect(
      articleSchema.safeParse({
        ...draft,
        blocks: [
          { kind: "video", provider: "youtube", videoId: "https://evil.test/", caption: "Demo" },
        ],
      }).success,
    ).toBe(false);
    expect(
      articleSchema.safeParse({
        ...draft,
        blocks: [{ kind: "paragraph", text: "unsafe", format: { link: "javascript:alert(1)" } }],
      }).success,
    ).toBe(false);
  });

  it("keeps explicit global colors ahead of the optional rotation", () => {
    const look = applyAppearance(
      { slug: draft.slug, appearance: { viewIcon: "none" } },
      {
        defaults: { contentsBackground: "#222222" },
        rotation: ["#111111"],
      },
    );
    expect(look.contentsBackground).toBe("#222222");
    expect(look.viewIcon).toBe("none");
  });

  it("enforces readable text over section and card surfaces", () => {
    const result = sectionPaint({
      ...sectionDefaults(hotHomepageSection),
      paint: {
        section: "#080808",
        card: "#fffdf8",
        text: "#19181e",
        heading: "#19181e",
      },
    });
    expect(result.sectionText).toBe("#ffffff");
    expect(result.cardText).toBe("#19181e");
  });

  it("outputs separate crawler tags for an X override and noindex", () => {
    expect(socialMetadataSchema.safeParse({ canonical: "javascript:alert(1)" }).success).toBe(
      false,
    );
    const tags = socialHead({
      origin: "https://example.test",
      path: "/articles/finding",
      type: "article",
      title: "Open Graph headline",
      description: "Introduction",
      image: "/cover.png",
      imageAlt: "",
      settings: {
        noindex: true,
        canonical: "https://example.test/canonical",
        x: { title: "X headline" },
      },
    });
    expect(tags.links[0]?.href).toBe("https://example.test/canonical");
    expect(tags.meta).toContainEqual({ name: "robots", content: "noindex, follow" });
    expect(tags.meta).toContainEqual({ name: "twitter:title", content: "X headline" });
    expect(tags.meta).toContainEqual({ property: "og:title", content: "Open Graph headline" });
  });
});
