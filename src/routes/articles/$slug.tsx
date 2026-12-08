import { resolveProductImage } from "@/lib/product-images";
import { PageAdvertising } from "@/components/storefront/AdPlacement";
import { SharingActions } from "@/components/storefront/SharingActions";
import { searchCopy, socialCopy, socialHead } from "@/lib/social-metadata";
import { useEffect, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { SaveArticleButton } from "@/components/articles/SaveArticleButton";
import { ArticleContent } from "@/components/articles/ArticleContent";
import { StorefrontFooter, StorefrontHeader } from "@/components/storefront/StorefrontHeader";
import {
  getArticleFn,
  getArticleProducts,
  getPublishedArticlesFn,
  recordArticleViewFn,
} from "@/lib/articles.functions";
import { getOrCreateVoterKey } from "@/lib/voter-key";

export const Route = createFileRoute("/articles/$slug")({
  loader: async ({ params }) => {
    if (!/^[a-z0-9][a-z0-9-]{0,139}$/.test(params.slug)) throw notFound();
    const [result, related] = await Promise.all([
      getArticleFn({ data: { slug: params.slug } }),
      getPublishedArticlesFn({ data: { limit: 4 } }),
    ]);
    if (!result) throw notFound();
    const slugs = [
      ...new Set(
        result.article.blocks.flatMap((block) => (block.kind === "product" ? [block.slug] : [])),
      ),
    ];
    return {
      ...result,
      products: await getArticleProducts({ data: slugs }),
      related: related.articles.filter((article) => article.slug !== params.slug).slice(0, 3),
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { article, origin } = loaderData;
    const social = socialCopy(
      article.title,
      article.excerpt,
      resolveProductImage(article.image_url),
      article.appearance.social,
    );
    const head = socialHead({
      ...social,
      origin,
      path: `/articles/${article.slug}`,
      type: "article",
      imageAlt: article.image_alt || article.title,
      settings: article.appearance.social,
    });
    const search = searchCopy(
      `${article.title} — Savers Haven`,
      article.excerpt,
      article.appearance.social,
    );
    return {
      ...head,
      meta: [
        { title: search.title },
        { name: "description", content: search.description },
        ...head.meta,
      ],
    };
  },
  component: ArticlePage,
});

function ArticlePage() {
  const data = Route.useLoaderData();
  return <ArticlePageContent key={data.article.id} />;
}
function ArticlePageContent() {
  const { article, defaults, related, origin, products } = Route.useLoaderData();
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
        <ArticleContent
          article={article}
          globals={defaults}
          views={views}
          initialProducts={products}
        />
        <div className="mx-auto flex max-w-[76ch] flex-wrap gap-3 text-sm font-bold">
          <SaveArticleButton articleId={article.id} slug={article.slug} />
          <SharingActions
            url={new URL(`/articles/${article.slug}`, origin).href}
            title={article.title}
          />
        </div>
        <PageAdvertising location="article" />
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
