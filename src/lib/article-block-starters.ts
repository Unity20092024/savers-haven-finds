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
} satisfies Record<ArticleBlock["kind"], string>;

export function blankBlock(kind: ArticleBlock["kind"]): ArticleBlock {
  const starters: Record<ArticleBlock["kind"], ArticleBlock> = {
    paragraph: { kind: "paragraph", text: "" },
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
