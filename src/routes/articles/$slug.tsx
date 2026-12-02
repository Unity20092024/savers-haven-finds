import { ShareGraphicButton } from "@/components/storefront/ShareGraphicButton";
import { useEffect, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { SaveArticleButton } from "@/components/articles/SaveArticleButton";
import { ArticleContent } from "@/components/articles/ArticleContent";
import { StorefrontFooter, StorefrontHeader } from "@/components/storefront/StorefrontHeader";
import {
  getArticleFn,
  getPublishedArticlesFn,
  recordArticleViewFn,
} from "@/lib/articles.functions";
import { shareOnFacebook } from "@/lib/share";
import { getOrCreateVoterKey } from "@/lib/voter-key";

export const Route = createFileRoute("/articles/$slug")({
  loader: async ({ params }) => {
    if (!/^[a-z0-9][a-z0-9-]{0,139}$/.test(params.slug)) throw notFound();
    const [result, related] = await Promise.all([
      getArticleFn({ data: { slug: params.slug } }),
      getPublishedArticlesFn({ data: { limit: 4 } }),
    ]);
    if (!result) throw notFound();
    return {
      ...result,
      related: related.articles.filter((article) => article.slug !== params.slug).slice(0, 3),
    };
  },
  head: ({ loaderData }) => {
    const article = loaderData?.article;
    return {
      meta: article
        ? [
            { title: `${article.title} — Savers Haven` },
            { name: "description", content: article.excerpt },
            { property: "og:type", content: "article" },
            { property: "og:title", content: article.title },
            { property: "og:description", content: article.excerpt },
            ...(article.image_url ? [{ property: "og:image", content: article.image_url }] : []),
          ]
        : [],
    };
  },
  component: ArticlePage,
});

function ArticlePage() {
  const data = Route.useLoaderData();
  return <ArticlePageContent key={data.article.id} />;
}
function ArticlePageContent() {
  const { article, defaults, related } = Route.useLoaderData();
  const [views, setViews] = useState(article.view_count);
  const record = useServerFn(recordArticleViewFn);
  useEffect(() => {
    const voterKey = getOrCreateVoterKey();
    if (!voterKey) return;
    let active = true;
    void record({ data: { id: article.id, voterKey } })
      .then((total) => {
        if (active && typeof total === "number") setViews(total);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [article.id, record]);
  return (
    <>
      <StorefrontHeader />
      <main className="mx-auto space-y-10 px-4 py-8 sm:py-12">
        <ArticleContent article={article} globals={defaults} views={views} />
        <div className="mx-auto flex max-w-[76ch] flex-wrap gap-3 text-sm font-bold">
          <button
            type="button"
            className="rounded bg-brand-cyan px-3 py-2 underline"
            onClick={async () => {
              try {
                if (navigator.share)
                  await navigator.share({ title: article.title, url: window.location.href });
                else {
                  await navigator.clipboard.writeText(window.location.href);
                  toast.success("Article link copied.");
                }
              } catch (error) {
                if (!(error instanceof DOMException && error.name === "AbortError"))
                  toast.error("Could not share this article.");
              }
            }}
          >
            Share article
          </button>
          <SaveArticleButton articleId={article.id} slug={article.slug} />
          <ShareGraphicButton
            slug={article.slug}
            title={article.title}
            caption={article.topic || "Savers Haven journal"}
            image={article.image_url}
          />
          <button
            type="button"
            className="rounded bg-paper px-3 py-2 underline"
            onClick={() => shareOnFacebook(`/articles/${article.slug}`)}
          >
            Share on Facebook
          </button>
          <button
            type="button"
            className="rounded bg-paper px-3 py-2 underline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                toast.success("Article link copied.");
              } catch {
                toast.error("Could not copy the article link.");
              }
            }}
          >
            Copy link
          </button>
        </div>
        {!!related.length && (
          <section className="mx-auto max-w-[76ch] space-y-3">
            <h2 className="font-display text-xl uppercase">More to read</h2>
            <ul className="list-disc space-y-2 pl-5">
              {related.map((item) => (
                <li key={item.id}>
                  <Link
                    to="/articles/$slug"
                    params={{ slug: item.slug }}
                    className="font-bold underline"
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <StorefrontFooter />
    </>
  );
}
