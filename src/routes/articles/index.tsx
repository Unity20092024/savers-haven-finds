import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { ArticleCard } from "@/components/articles/ArticleContent";
import { getPublishedArticlesFn } from "@/lib/articles.functions";

export const Route = createFileRoute("/articles/")({
  validateSearch: z.object({ page: z.coerce.number().int().min(1).max(1000).catch(1).default(1) }),
  loaderDeps: ({ search }) => ({ page: search.page }),
  loader: ({ deps }) => getPublishedArticlesFn({ data: { page: deps.page } }),
  head: () => ({ meta: [{ title: "Articles — Savers Haven" }] }),
  component: ArticlesPage,
});
function ArticlesPage() {
  const { articles, total, defaults } = Route.useLoaderData();
  const { page } = Route.useSearch();
  return (
    <StorefrontPage title="Articles" word="READ">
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
          <Link to="/articles" search={{ page: page - 1 }} className="font-bold underline">
            Previous page
          </Link>
        )}
        {page * 12 < total && (
          <Link to="/articles" search={{ page: page + 1 }} className="font-bold underline">
            Next page
          </Link>
        )}
      </nav>
    </StorefrontPage>
  );
}
