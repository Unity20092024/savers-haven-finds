import type { ArticleBlock } from "./articles";

const blankPhoto = { url: "", alt: "", caption: "" };

export const blockTitles = {
  paragraph: "Paragraph",
  heading: "Heading",
  quote: "Quote",
  image: "Image",
  product: "Affiliate product",
  list: "List",
  table: "Table",
  gallery: "Gallery",
  video: "Video",
  divider: "Divider",
  flip: "Flip card",
  comparison: "Before and after",
  convo: "Conversation",
  personality: "Personality quiz",
  activity: "Community activity",
} satisfies Record<ArticleBlock["kind"], string>;

export function blankBlock(kind: ArticleBlock["kind"]): ArticleBlock {
  if (kind === "personality") {
    const outcomes = Array.from({ length: 2 }, () => ({
      id: crypto.randomUUID(),
      title: "",
      description: "",
    }));
    return {
      kind,
      quizId: crypto.randomUUID(),
      outcomes,
      questions: [
        { prompt: "", options: outcomes.map(({ id }) => ({ title: "", weights: { [id]: 1 } })) },
      ],
    };
  }
  const starters: Record<Exclude<ArticleBlock["kind"], "personality">, ArticleBlock> = {
    paragraph: { kind: "paragraph", text: "" },
    activity: { kind: "activity", activityId: "" },
    heading: { kind: "heading", text: "" },
    quote: { kind: "quote", text: "", attribution: "", style: "minimal" },
    image: { kind: "image", url: "", alt: "" },
    product: { kind: "product", slug: "", text: "" },
    list: { kind: "list", ordered: true, items: [""] },
    gallery: { kind: "gallery", photos: [blankPhoto] },
    table: {
      kind: "table",
      rows: [
        ["", ""],
        ["", ""],
      ],
    },
    video: { kind: "video", provider: "youtube", videoId: "", caption: "" },
    divider: { kind: "divider" },
    flip: { kind: "flip", front: "", back: "" },
    comparison: { kind: "comparison", before: blankPhoto, after: blankPhoto },
    convo: { kind: "convo", fictional: true, messages: [{ speaker: "", text: "" }] },
  };
  return starters[kind];
}
