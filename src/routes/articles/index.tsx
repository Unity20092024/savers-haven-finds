import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { ArticleCard } from "@/components/articles/ArticleContent";
import { getPublishedArticlesFn } from "@/lib/articles.functions";
import { articleFormats, articleFormatLabels } from "@/lib/articles";

export const Route = createFileRoute("/articles/")({
  validateSearch: z.object({
    page: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
    format: z.enum(articleFormats).optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => ({ page: search.page, format: search.format }),
  loader: ({ deps }) => getPublishedArticlesFn({ data: deps }),
  head: () => ({ meta: [{ title: "Articles — Savers Haven" }] }),
  component: ArticlesPage,
});
function ArticlesPage() {
  const { articles, total, defaults } = Route.useLoaderData();
  const { page, format } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <StorefrontPage title="Articles" word="READ">
      <label className="block w-full max-w-xs text-sm font-bold">
        Content format
        <select
          className="mt-1 block min-h-11 w-full border-2 border-ink bg-paper px-2"
          value={format ?? ""}
          onChange={(event) => {
            const next = z.enum(articleFormats).safeParse(event.currentTarget.value);
            void navigate({ search: { page: 1, format: next.data } });
          }}
        >
          <option value="">All editorial formats</option>
          {articleFormats.map((item) => (
            <option key={item} value={item}>
              {articleFormatLabels[item]}
            </option>
          ))}
        </select>
      </label>
      {!articles.length && <p>No articles are available on this page.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
        {articles.map((article, index) => (
          <ArticleCard
            key={article.id}
            article={article}
            globals={defaults}
            lead={page === 1 && index === 0}
          />
        ))}
      </div>
      <nav aria-label="Article pages" className="flex gap-4">
        {page > 1 && (
          <Link to="/articles" search={{ page: page - 1, format }} className="font-bold underline">
            Previous page
          </Link>
        )}
        {page * 12 < total && (
          <Link to="/articles" search={{ page: page + 1, format }} className="font-bold underline">
            Next page
          </Link>
        )}
      </nav>
    </StorefrontPage>
  );
}
