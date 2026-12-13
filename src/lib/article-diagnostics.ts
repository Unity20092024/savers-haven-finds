import type { ArticleInput } from "./articles";
import { searchCopy } from "./social-metadata";

export function articleDiagnostics(article: ArticleInput) {
  const { title, description } = searchCopy(
    article.title,
    article.excerpt,
    article.appearance.social,
  );
  const issues: string[] = [];
  if (title.trim().length > 60) issues.push("Search title exceeds 60 characters.");
  if (!description.trim()) issues.push("Add a search description or excerpt.");
  else if (description.trim().length > 160)
    issues.push("Search description exceeds 160 characters.");
  if (article.image_url.trim() && !article.image_alt.trim())
    issues.push("Add alternative text to the featured image.");
  const metadata = article.appearance.social;
  if (metadata?.canonical) {
    const canonical = URL.parse(metadata.canonical);
    if (canonical?.protocol !== "https:" || canonical.username || canonical.password)
      issues.push("Enter an absolute HTTPS canonical URL.");
  }
  if (!article.blocks.length) issues.push("Add article content.");
  let heading = 1;
  for (const [index, block] of article.blocks.entries()) {
    const label = `Block ${index + 1}`;
    if (block.kind === "heading") {
      const next = Number(block.level ?? 2);
      if (next > heading + 1) issues.push(`${label} skips from H${heading} to H${next}.`);
      heading = next;
    }
    const photos =
      block.kind === "image"
        ? [block]
        : block.kind === "gallery"
          ? block.photos
          : block.kind === "comparison"
            ? [block.before, block.after]
            : block.kind === "list"
              ? block.items.flatMap((item) =>
                  typeof item === "string" || !item.photo ? [] : [item.photo],
                )
              : block.kind === "convo"
                ? block.messages.flatMap((message) => (message.photo ? [message.photo] : []))
                : block.kind === "personality"
                  ? [
                      { url: block.coverImage ?? "", alt: block.coverAlt ?? "" },
                      ...[
                        ...block.outcomes,
                        ...block.questions.flatMap(({ options }) => options),
                      ].map(({ image, alt }) => ({ url: image ?? "", alt: alt ?? "" })),
                    ]
                  : [];
    const missing = photos.filter(({ url, alt }) => url.trim() && !alt.trim()).length;
    if (missing)
      issues.push(
        `${label} has ${missing} ${missing === 1 ? "image" : "images"} without alternative text.`,
      );
  }
  return issues;
}
