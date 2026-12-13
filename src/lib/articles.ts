import { isArticleMediaPath } from "./article-media";
import { z } from "zod";
import { cardStickers } from "./card-appearance";
import { socialMetadataSchema } from "./social-metadata";

const color = z.string().regex(/^#[a-f0-9]{6}$/i);
export const articlePalettes = {
  Stone: "#19181e",
  Purple: "#4e2379",
  Blue: "#213881",
  Pink: "#f8a8ce",
  White: "#fffdf8",
};
const image = z
  .string()
  .trim()
  .max(1200)
  .refine((value) => {
    if (
      !value ||
      (value.startsWith("storage:") && isArticleMediaPath(value.slice("storage:".length)))
    )
      return true;
    const url = URL.parse(value);
    return url?.protocol === "https:" && !url.username && !url.password;
  }, "Use an HTTPS image URL.");

export const articleViewIcons = [
  "none",
  "fire",
  "heart",
  "heart-eyes",
  "laugh",
  "shocked",
  "trending",
  "bolt",
] as const;
export const articleFormats = [
  "article",
  "listicle",
  "flip-cards",
  "before-after",
  "convo",
  "gift-guide",
  "product-roundup",
  "personality-quiz",
] as const;
export const articleFormatLabels = {
  article: "Article",
  listicle: "Viral List",
  "flip-cards": "Flip Cards",
  "before-after": "Before & After",
  convo: "Convo",
  "gift-guide": "Gift Guide",
  "product-roundup": "Product Roundup",
  "personality-quiz": "Personality Quiz",
} as const;

export const articleAppearance = z.object({
  stripBackground: color.optional(),
  stripText: color.optional(),
  eyeColor: color.optional(),
  showFlame: z.boolean().optional(),
  viewIcon: z.enum(articleViewIcons).optional(),
  format: z.enum(articleFormats).optional(),
  contentsVisible: z.boolean().optional(),
  contentsBackground: color.optional(),
  contentsBorder: color.optional(),
  contentsText: color.optional(),
  contentsAccent: color.optional(),
  sticker: z.enum(cardStickers).optional(),
  stickerSide: z.enum(["left", "right"]).optional(),
  stickerSize: z.number().int().min(24).max(96).optional(),
  badgeColor: color.optional(),
  badgeTextColor: color.optional(),
  badgeStyle: z.enum(["angled", "raised", "ribbon"]).optional(),
  badgeSide: z.enum(["left", "right"]).optional(),
  badgeVisible: z.boolean().optional(),
  cardLayout: z.enum(["image", "overlay", "horizontal"]).optional(),
  social: socialMetadataSchema.optional(),
});
const blockFormat = z.object({
  font: z.enum(["body", "display", "mono"]).optional(),
  size: z.number().int().min(12).max(48).optional(),
  align: z.enum(["left", "center", "right"]).optional(),
  color: color.optional(),
  background: color.optional(),
  spacing: z.number().int().min(0).max(40).optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  link: image.optional(),
});
const photo = z.object({
  url: image.min(1),
  alt: z.string().max(180),
  caption: z.string().max(200),
});
export const personalityQuiz = z
  .object({
    kind: z.literal("personality"),
    quizId: z.uuid(),
    title: z.string().trim().max(120).optional(),
    intro: z.string().trim().max(400).optional(),
    coverImage: image.optional(),
    coverAlt: z.string().max(180).optional(),
    sticker: z.enum(cardStickers).optional(),
    outcomes: z
      .array(
        z.object({
          id: z.uuid(),
          title: z.string().trim().min(1).max(120),
          description: z.string().trim().min(1).max(1200),
          image: image.optional(),
          alt: z.string().max(180).optional(),
        }),
      )
      .min(2)
      .max(6),
    questions: z
      .array(
        z.object({
          prompt: z.string().trim().min(1).max(240),
          options: z
            .array(
              z.object({
                title: z.string().trim().min(1).max(160),
                image: image.optional(),
                alt: z.string().max(180).optional(),
                emoji: z.string().trim().max(24).optional(),
                weights: z.record(z.uuid(), z.number().int().min(0).max(10)),
              }),
            )
            .min(2)
            .max(6),
        }),
      )
      .min(1)
      .max(15),
  })
  .superRefine(({ outcomes, questions }, context) => {
    const ids = new Set(outcomes.map(({ id }) => id));
    if (ids.size !== outcomes.length)
      context.addIssue({
        code: "custom",
        path: ["outcomes"],
        message: "Each quiz outcome needs a unique ID.",
      });
    questions.forEach((question, index) => {
      if (
        question.options.some(
          ({ weights }) =>
            Object.keys(weights).some((key) => !ids.has(key)) ||
            !Object.values(weights).some((weight) => weight > 0),
        )
      ) {
        context.addIssue({
          code: "custom",
          path: ["questions", index],
          message: "Give every quiz answer at least one positive outcome weight.",
        });
      }
    });
  });
export type PersonalityQuiz = z.infer<typeof personalityQuiz>;

export function personalityResult(quiz: PersonalityQuiz, answers: readonly number[]) {
  if (answers.length !== quiz.questions.length) return undefined;
  const selected = quiz.questions.map((question, index) => question.options[answers[index] ?? -1]);
  if (selected.some((answer) => !answer)) return undefined;
  let highest = -1;
  let result: PersonalityQuiz["outcomes"][number] | undefined;
  for (const outcome of quiz.outcomes) {
    const score = selected.reduce((sum, answer) => sum + (answer?.weights[outcome.id] ?? 0), 0);
    if (score <= highest) continue;
    highest = score;
    result = outcome;
  }
  return result;
}

const articleProductSlug = z.string().regex(/^[a-z0-9-]{1,160}$/);
const listEntry = z.object({
  text: z.string().trim().min(1).max(500),
  photo: photo.optional(),
  product: articleProductSlug.optional(),
});
export type ArticleListEntry = z.infer<typeof listEntry>;

const block = z.discriminatedUnion("kind", [
  personalityQuiz,
  z.object({ kind: z.literal("activity"), activityId: z.uuid() }),
  z.object({
    kind: z.literal("paragraph"),
    text: z.string().trim().min(1).max(6000),
    format: blockFormat.optional(),
  }),
  z.object({
    kind: z.literal("heading"),
    text: z.string().trim().min(1).max(140),
    level: z.enum(["2", "3", "4", "5", "6"]).optional(),
  }),
  photo.extend({ kind: z.literal("image"), caption: z.string().max(200).optional() }),
  z.object({ kind: z.literal("gallery"), photos: z.array(photo).min(1).max(12) }),
  z.object({
    kind: z.literal("list"),
    ordered: z.boolean(),
    items: z
      .array(z.union([z.string().trim().min(1).max(500), listEntry]))
      .min(1)
      .max(40),
  }),
  z
    .object({
      kind: z.literal("table"),
      rows: z
        .array(z.array(z.string().max(250)).min(2).max(8))
        .min(2)
        .max(40),
    })
    .refine(
      (block) => block.rows.every((row) => row.length === block.rows[0]?.length),
      "Table rows must have equal columns.",
    ),
  z.object({ kind: z.literal("divider") }),
  z
    .object({
      kind: z.literal("video"),
      provider: z.enum(["youtube", "vimeo"]),
      videoId: z.string().regex(/^[a-zA-Z0-9_-]{1,24}$/),
      caption: z.string().trim().min(1).max(160),
    })
    .refine(
      (block) =>
        block.provider === "youtube"
          ? /^[\w-]{11}$/.test(block.videoId)
          : /^\d{5,12}$/.test(block.videoId),
      "Enter a valid video ID.",
    ),
  z.object({
    kind: z.literal("flip"),
    front: z.string().trim().min(1).max(500),
    back: z.string().trim().min(1).max(1200),
    frontImage: image.optional(),
    backImage: image.optional(),
  }),
  z.object({ kind: z.literal("comparison"), before: photo, after: photo }),
  z.object({
    kind: z.literal("convo"),
    fictional: z.boolean(),
    messages: z
      .array(
        z.object({
          speaker: z.string().trim().min(1).max(80),
          text: z.string().trim().min(1).max(1200),
          avatar: image.optional(),
          photo: photo.optional(),
          side: z.enum(["left", "right"]).optional(),
          timestamp: z
            .string()
            .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)
            .optional(),
        }),
      )
      .min(1)
      .max(24),
  }),
  z.object({
    kind: z.literal("product"),
    slug: articleProductSlug,
    text: z.string().trim().min(1).max(140),
  }),
  z.object({
    kind: z.literal("quote"),
    text: z.string().trim().min(1).max(1600),
    attribution: z.string().max(140),
    style: z.enum(["minimal", "raised"]),
    background: color.optional(),
    border: color.optional(),
    foreground: color.optional(),
    accent: color.optional(),
  }),
]);
export const maxArticleActivities = 5;

export const articleSchema = z
  .object({
    id: z.uuid().optional(),
    title: z.string().trim().min(1).max(160),
    slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,139}$/),
    excerpt: z.string().trim().max(600),
    topic: z.string().trim().max(60),
    image_url: image,
    image_alt: z.string().max(180),
    author_name: z.string().trim().min(1).max(80),
    author_avatar_url: image,
    blocks: z.array(block).max(100),
    appearance: articleAppearance,
    published_at: z.iso.datetime({ offset: true }).nullable(),
  })
  .refine(({ blocks }) => {
    const ids = blocks.flatMap((item) => (item.kind === "personality" ? [item.quizId] : []));
    return new Set(ids).size === ids.length;
  }, "Each quiz needs a unique ID.")
  .refine(({ blocks }) => {
    const ids = blocks.flatMap((block) => (block.kind === "activity" ? [block.activityId] : []));
    return ids.length <= maxArticleActivities && new Set(ids).size === ids.length;
  }, "An article can include up to five different community activities.");
export type ArticleInput = z.infer<typeof articleSchema>;
export type Article = ArticleInput & {
  id: string;
  first_published_at: string | null;
  view_count: number;
};
export type ArticleBlock = z.infer<typeof block>;
export const blankAppearance = {
  showFlame: true,
  contentsVisible: true,
  sticker: "",
  stickerSide: "right",
  badgeStyle: "angled",
  badgeSide: "left",
  badgeVisible: true,
  cardLayout: "image",
} satisfies z.infer<typeof articleAppearance>;
export type Appearance = z.infer<typeof articleAppearance> & {
  [Key in keyof typeof blankAppearance]: NonNullable<z.infer<typeof articleAppearance>[Key]>;
};

export const articleGlobalSchema = z.object({
  defaults: articleAppearance.default({}),
  rotation: z.array(color).max(8).default([]),
});
export type ArticleGlobal = z.infer<typeof articleGlobalSchema>;

export function readArticleGlobals(value: unknown): ArticleGlobal {
  return articleGlobalSchema.safeParse(value).data ?? { defaults: {}, rotation: [] };
}

export function readingTime(blocks: readonly ArticleBlock[]) {
  const words = blocks.flatMap((item) =>
    "text" in item ? (item.text.match(/\S+/g) ?? []) : [],
  ).length;
  return Math.max(1, Math.ceil(words / 225));
}

export function headings(blocks: readonly ArticleBlock[]) {
  return blocks.flatMap((item, index) =>
    item.kind === "heading" ? [{ text: item.text, id: `section-${index + 1}` }] : [],
  );
}

function luminance(hex: string) {
  const values = hex
    .slice(1)
    .match(/../g)
    ?.map((channel) => {
      const value = parseInt(channel, 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    }) ?? [0, 0, 0];
  return (values[0] ?? 0) * 0.2126 + (values[1] ?? 0) * 0.7152 + (values[2] ?? 0) * 0.0722;
}

export function readableColor(background: string, preferred?: string) {
  const bg = luminance(background);
  if (preferred) {
    const candidate = luminance(preferred);
    if ((Math.max(bg, candidate) + 0.05) / (Math.min(bg, candidate) + 0.05) >= 4.5)
      return preferred;
  }
  return bg > 0.179 ? "#000000" : "#ffffff";
}

export function applyAppearance(
  article: Pick<ArticleInput, "slug" | "appearance">,
  global: ArticleGlobal,
): Appearance {
  const slot = Array.from(article.slug).reduce(
    (value, letter) => (value * 33 + letter.charCodeAt(0)) >>> 0,
    0,
  );
  const rotated = global.rotation.length
    ? global.rotation[slot % global.rotation.length]
    : undefined;
  return {
    ...blankAppearance,
    ...Object.fromEntries(
      Object.entries(global.defaults).filter(([, value]) => value !== undefined),
    ),
    ...Object.fromEntries(
      Object.entries(article.appearance).filter(([, value]) => value !== undefined),
    ),
    stripBackground:
      article.appearance.stripBackground ??
      global.defaults.stripBackground ??
      rotated ??
      articlePalettes.Stone,
    contentsBackground:
      article.appearance.contentsBackground ??
      global.defaults.contentsBackground ??
      rotated ??
      articlePalettes.Stone,
  };
}

export function articleProductSlugs(blocks: ArticleBlock[]) {
  return [
    ...new Set(
      blocks
        .flatMap((block) => {
          if (block.kind === "product") return [block.slug];
          if (block.kind !== "list") return [];
          return block.items.flatMap((item) =>
            typeof item === "string" || !item.product ? [] : [item.product],
          );
        })
        .filter((slug) => articleProductSlug.safeParse(slug).success),
    ),
  ].slice(0, 100);
}
