import { articleDiagnostics } from "@/lib/article-diagnostics";
import { personalityQuiz, personalityResult } from "@/lib/articles";
import { describe, expect, it } from "vitest";
import { applyAppearance, articleProductSlugs, articleSchema } from "@/lib/articles";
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

  it("reports heading jumps, metadata problems and missing image alt text", () => {
    const issues = articleDiagnostics(
      articleSchema.parse({
        ...draft,
        title: "A".repeat(61),
        image_url: "https://example.test/hero.png",
        blocks: [
          { kind: "heading", level: "3", text: "Start" },
          {
            kind: "list",
            ordered: false,
            items: [
              {
                text: "Item",
                photo: { url: "https://example.test/item.png", alt: "", caption: "" },
              },
            ],
          },
        ],
      }),
    );
    expect(issues).toContain("Search title exceeds 60 characters.");
    expect(issues).toContain("Add a search description or excerpt.");
    expect(issues).toContain("Add alternative text to the featured image.");
    expect(issues).toContain("Block 1 skips from H1 to H3.");
    expect(issues).toContain("Block 2 has 1 image without alternative text.");
  });

  it("stores bounded, distinct community activity references", () => {
    const activityId = (i: number) => `11111111-1111-4111-8111-${String(i).padStart(12, "0")}`;
    const embed = (i: number) => ({ kind: "activity", activityId: activityId(i) });
    expect(articleSchema.safeParse({ ...draft, blocks: [embed(1), embed(2)] }).success).toBe(true);
    expect(articleSchema.safeParse({ ...draft, blocks: [embed(1), embed(1)] }).success).toBe(false);
    expect(
      articleSchema.safeParse({ ...draft, blocks: [1, 2, 3, 4, 5, 6].map(embed) }).success,
    ).toBe(false);
    expect(
      articleSchema.safeParse({ ...draft, blocks: [{ kind: "activity", activityId: "not-an-id" }] })
        .success,
    ).toBe(false);
  });

  it("keeps plain lists and validates optional commerce, photos, and conversation timestamps", () => {
    const photo = {
      url: "https://example.test/view.jpg",
      alt: "Product detail",
      caption: "Close up",
    };
    const current = articleSchema.parse({
      ...draft,
      blocks: [
        {
          kind: "list",
          ordered: true,
          items: ["Legacy entry", { text: "Another item", photo, product: "retro-lamp" }],
        },
        { kind: "product", slug: "retro-lamp", text: "View the offer" },
        {
          kind: "convo",
          fictional: true,
          messages: [
            { speaker: "Editor", text: "Hello", photo, side: "right", timestamp: "09:30" },
          ],
        },
      ],
    });
    expect(articleProductSlugs(current.blocks)).toEqual(["retro-lamp"]);
    expect(current.blocks[0]).toMatchObject({ items: ["Legacy entry", { photo }] });
    expect(
      articleSchema.safeParse({
        ...draft,
        blocks: [
          {
            kind: "convo",
            fictional: false,
            messages: [{ speaker: "Editor", text: "Hello", timestamp: "25:00" }],
          },
        ],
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
    expect(result.border).toBe("#fffdf8");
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

describe("weighted personality quizzes", () => {
  const first = "8ba3f0cc-051c-4ddd-a483-ec12775b1551";
  const second = "4d7762e4-5352-42ee-a589-e28d058da78e";
  const quiz = personalityQuiz.parse({
    kind: "personality",
    quizId: "01c9bf68-7d7c-410a-8899-acbb2925734c",
    outcomes: [
      { id: first, title: "Bright", description: "Colorful finds" },
      { id: second, title: "Quiet", description: "Minimal finds" },
    ],
    questions: [
      {
        prompt: "Choose a shelf",
        options: [
          { title: "Neon", weights: { [first]: 3, [second]: 1 } },
          { title: "Wood", weights: { [second]: 3 } },
        ],
      },
      {
        prompt: "Choose a desk",
        options: [
          { title: "Yellow", weights: { [first]: 2 } },
          { title: "Natural", weights: { [second]: 2 } },
        ],
      },
    ],
  });

  it("scores answers and breaks ties in configured outcome order", () => {
    expect(personalityResult(quiz, [0, 0])?.id).toBe(first);
    expect(personalityResult(quiz, [1, 1])?.id).toBe(second);
    expect(personalityResult(quiz, [0, 1])?.id).toBe(first);
    expect(personalityResult(quiz, [0])).toBeUndefined();
    expect(personalityResult(quiz, [2, 0])).toBeUndefined();
  });

  it("rejects answer weights that refer to deleted or unconfigured outcomes", () => {
    const invalid = structuredClone(quiz);
    invalid.questions[0]!.options[0]!.weights = { [quiz.quizId]: 2 };
    expect(personalityQuiz.safeParse(invalid).success).toBe(false);
  });
});
