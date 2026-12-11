import { articleDiagnostics } from "@/lib/article-diagnostics";
import type { ArticleInput } from "@/lib/articles";

export function ArticleDiagnostics({
  article,
  compact = false,
}: {
  article: ArticleInput;
  compact?: boolean;
}) {
  const issues = articleDiagnostics(article);
  return (
    <div
      className={
        compact ? "space-y-1 text-sm" : "space-y-2 rounded border border-ink/30 p-3 text-sm"
      }
    >
      {!compact && <h2 className="font-bold">Editorial and SEO checks</h2>}
      {article.appearance.social?.noindex && <p>Search indexing is disabled for this article.</p>}
      {issues.length === 0 ? (
        <p>No issues found by these checks.</p>
      ) : (
        <ul className="list-disc space-y-1 pl-5">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      {!compact && <p>Search engines choose how titles and descriptions display.</p>}
    </div>
  );
}
