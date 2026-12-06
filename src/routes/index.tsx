import { HomeCommunityPhotos } from "@/components/community/HomeCommunityPhotos";
import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AdPlacement } from "@/components/storefront/AdPlacement";
import { HomeArticleSection } from "@/components/articles/HomeArticleSection";
import { getHomepageArticles } from "@/lib/articles.functions";
import { isActiveAd, newArticleSection } from "@/lib/homepage-editorial";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CategoryCards, DiscoveryCard } from "@/components/storefront/Discovery";
import { DiscoveryHero, DiscoveryIntro } from "@/components/storefront/DiscoveryLanding";
import { EditorialHeading, EditorialLayout } from "@/components/storefront/Editorial";
import { publicSettings } from "@/lib/storefront-settings";
import { planHomepage, productBuyLabel, readDesign } from "@/lib/editorial";
import { StorefrontFooter, StorefrontHeader } from "@/components/storefront/StorefrontHeader";
import { VoteStrip } from "@/components/storefront/VoteStrip";
import { ProductDetailModal } from "@/components/storefront/ProductDetailModal";
import {
  castVoteFn,
  getStorefrontCatalog,
  getVoterVotesFn,
  recordProductViewFn,
} from "@/lib/deals.functions";
import { type CategoryItem } from "@/lib/deals-logic";
import { getOrCreateVoterKey } from "@/lib/voter-key";

const storefrontQueryOptions = queryOptions({
  queryKey: ["storefront-catalog"],
  queryFn: () => getStorefrontCatalog(),
});

const defaultArticleSections = [newArticleSection("whats-the-tea")];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Savers Haven — Find Your Next Obsession" },
      {
        name: "description",
        content:
          "Discover strange, useful, and downright delightful finds. Explore real products, gift ideas, deals, and recommendations from the Savers Haven community.",
      },
      { property: "og:title", content: "Savers Haven — Find Your Next Obsession" },
      {
        property: "og:description",
        content:
          "Discover strange, useful, and downright delightful finds for every kind of human.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    const [settings] = await Promise.all([
      context.queryClient.ensureQueryData(publicSettings),
      context.queryClient.ensureQueryData(storefrontQueryOptions),
    ]);
    const sections =
      readDesign(settings.settings["homepage_design"]).articleSections ?? defaultArticleSections;
    return {
      articles: await getHomepageArticles({ data: sections }),
      now: new Date().toISOString(),
    };
  },
  component: Index,
});

function Index() {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(storefrontQueryOptions);
  const { articles: articleLists, now } = Route.useLoaderData();
  const { data: settings } = useSuspenseQuery(publicSettings);
  const design = readDesign(settings.settings["homepage_design"]);
  const sections = planHomepage(data.homepageSections, design, data.products);
  const homeCategory = data.categories.find(({ slug }) => slug.includes("home"));
  const usedProducts = new Set(sections.flatMap(({ items }) => items.map(({ id }) => id)));
  const introductoryProduct =
    data.products.find((product) => product.is_trending) ??
    data.products.find((product) => product.is_featured) ??
    data.products[0];
  const categoryArt = data.products.filter(({ id }) => !usedProducts.has(id));
  const castVote = useServerFn(castVoteFn);
  const fetchVoterVotes = useServerFn(getVoterVotesFn);
  const recordView = useServerFn(recordProductViewFn);

  const [voterKey, setVoterKey] = useState("");
  const [userVotes, setUserVotes] = useState<Record<string, "up" | "down">>({});
  const [pendingProductId, setPendingProductId] = useState<string | null>(null);
  const activeVote = useRef(false);
  const voteRevision = useRef(0);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  useEffect(() => {
    const key = getOrCreateVoterKey();
    setVoterKey(key);
    if (!key) return;
    let active = true;
    const revision = voteRevision.current;
    void fetchVoterVotes({ data: { voterKey: key } })
      .then((map) => {
        if (active && revision === voteRevision.current) setUserVotes(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fetchVoterVotes]);

  useEffect(() => {
    if (!selectedProductId || !voterKey) return;
    void recordView({
      data: {
        productId: selectedProductId,
        voterKey,
        sourceTag: "homepage-gallery",
        referrer: document.referrer.slice(0, 500),
      },
    }).catch(() => {});
  }, [recordView, selectedProductId, voterKey]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, CategoryItem>();
    for (const c of data.categories) map.set(c.id, c);
    return map;
  }, [data.categories]);

  const selectedProduct = useMemo(
    () => data.products.find((p) => p.id === selectedProductId) ?? null,
    [data.products, selectedProductId],
  );

  async function handleVote(productId: string, voteType: "up" | "down") {
    const key = voterKey || getOrCreateVoterKey();
    if (!key) {
      toast.error("Enable browser storage to save a vote.");
      return;
    }
    if (activeVote.current) return;
    activeVote.current = true;
    voteRevision.current++;
    if (!voterKey) setVoterKey(key);
    setPendingProductId(productId);

    try {
      const res = await castVote({ data: { productId, voterKey: key, voteType } });
      queryClient.setQueryData(storefrontQueryOptions.queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          products: old.products.map((p) =>
            p.id === productId ? { ...p, thumbs_up: res.thumbsUp, thumbs_down: res.thumbsDown } : p,
          ),
        };
      });
      setUserVotes((prev) => {
        const copy = { ...prev };
        if (res.userVote) copy[productId] = res.userVote;
        else delete copy[productId];
        return copy;
      });
    } catch {
      toast.error("Could not save your vote. Try again.");
    } finally {
      activeVote.current = false;
      setPendingProductId(null);
    }
  }

  const usedArticles = new Set<string>();
  const communityPhotos = design.communityPhotos ?? {
    visible: true,
    order: 40,
    limit: 4,
    color: "cyan",
  };
  const pageSections = [
    ...(communityPhotos.visible ? [{ kind: "photos" as const, order: communityPhotos.order }] : []),
    ...sections.map((section) => ({
      kind: "products" as const,
      order: section.design.order,
      section,
    })),
    ...(design.ads ?? [])
      .filter((ad) => ad.location === "homepage" && isActiveAd(ad, now))
      .map((ad) => ({ kind: "ad" as const, order: ad.order, ad })),
    ...(design.articleSections ?? defaultArticleSections)
      .filter(({ visible }) => visible)
      .map((section) => ({ kind: "articles" as const, order: section.order, section })),
  ].sort((first, second) => first.order - second.order);
  return (
    <div className="landing-page min-h-screen bg-background text-foreground">
      <StorefrontHeader />

      <main>
        <div className="landing-shell">
          <DiscoveryHero />
          <DiscoveryIntro
            featured={introductoryProduct}
            design={design}
            voting={
              introductoryProduct && (
                <VoteStrip
                  compact
                  thumbsUp={introductoryProduct.thumbs_up}
                  thumbsDown={introductoryProduct.thumbs_down}
                  userVote={userVotes[introductoryProduct.id] ?? null}
                  isPending={!!pendingProductId}
                  onVote={(direction) => void handleVote(introductoryProduct.id, direction)}
                />
              )
            }
            onOpenDetail={(product) => setSelectedProductId(product.id)}
            collections={design.discoveryCollections}
            homeHref={homeCategory ? `/categories/${homeCategory.slug}` : undefined}
          />
        </div>

        <div
          id="deals-wall"
          className="mx-auto max-w-[1440px] space-y-8 px-4 py-6 sm:space-y-14 sm:px-6 sm:py-9"
        >
          {pageSections.map((entry) => {
            if (entry.kind === "photos")
              return (
                <HomeCommunityPhotos
                  key="community-photos"
                  limit={communityPhotos.limit}
                  color={communityPhotos.color}
                />
              );
            if (entry.kind === "ad") return <AdPlacement key={entry.ad.id} ad={entry.ad} />;
            if (entry.kind === "articles") {
              const items = (
                articleLists.find((list) => list.id === entry.section.id)?.articles ?? []
              )
                .filter((item) => !usedArticles.has(item.id))
                .slice(0, entry.section.limit);
              items.forEach(({ id }) => usedArticles.add(id));
              return (
                <HomeArticleSection
                  key={entry.section.id}
                  section={entry.section}
                  articles={items}
                />
              );
            }
            const { key, design: section, items } = entry.section;
            const categorySection = section.layout === "categories";
            if (categorySection ? data.categories.length === 0 : items.length === 0) return null;
            return (
              <section
                key={key}
                className={
                  section.background === "red"
                    ? "hot-section space-y-3 rounded-xl editorial-color-red p-3 sm:space-y-5 sm:p-6"
                    : "space-y-3 sm:space-y-5"
                }
                id={`homepage-${key}`}
                data-editorial-section={key}
              >
                <EditorialHeading design={section} />
                {categorySection ? (
                  <CategoryCards
                    catalog={data}
                    design={design}
                    section={section}
                    limit={section.limit}
                    headingLevel={3}
                    preferUnused={categoryArt}
                  />
                ) : (
                  <EditorialLayout design={section}>
                    {items.map((product, index) => (
                      <DiscoveryCard
                        key={product.id}
                        product={product}
                        design={section}
                        lead={section.layout === "mosaic" && index === 0}
                        rank={section.layout === "ranked" ? index + 1 : undefined}
                        pinned={section.featured.includes(product.id)}
                        appearance={{
                          ...design.categoryAppearance?.[product.category_id],
                          ...design.productAppearance?.[product.id],
                        }}
                        topic={categoryMap.get(product.category_id)?.name}
                        buyLabel={productBuyLabel(design, product.id)}
                        voting={
                          (section.layout === "featured" ||
                            (section.layout === "mosaic" && index === 0)) && (
                            <VoteStrip
                              compact
                              thumbsUp={product.thumbs_up}
                              thumbsDown={product.thumbs_down}
                              userVote={userVotes[product.id] ?? null}
                              isPending={!!pendingProductId}
                              onVote={(direction) => void handleVote(product.id, direction)}
                            />
                          )
                        }
                        onOpenDetail={(item) => setSelectedProductId(item.id)}
                      />
                    ))}
                  </EditorialLayout>
                )}
              </section>
            );
          })}
          {data.products.length === 0 && <p>No deals posted yet.</p>}
        </div>
      </main>

      <StorefrontFooter />

      {/* Product Detail & Multi-Image Popout Modal */}
      <ProductDetailModal
        product={selectedProduct}
        categoryName={
          selectedProduct ? (categoryMap.get(selectedProduct.category_id)?.name ?? "DEAL") : ""
        }
        appearance={
          selectedProduct
            ? {
                ...design.categoryAppearance?.[selectedProduct.category_id],
                ...design.productAppearance?.[selectedProduct.id],
              }
            : undefined
        }
        buyLabel={selectedProduct ? productBuyLabel(design, selectedProduct.id) : "BUY HERE"}
        userVote={selectedProduct ? (userVotes[selectedProduct.id] ?? null) : null}
        isVoting={!!pendingProductId}
        onClose={() => setSelectedProductId(null)}
        onVote={handleVote}
      />
    </div>
  );
}
