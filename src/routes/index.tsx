import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CategoryCards, DiscoveryCard } from "@/components/storefront/Discovery";
import { EditorialHeading, EditorialLayout } from "@/components/storefront/Editorial";
import { publicSettings } from "@/lib/storefront-settings";
import { designProducts, readDesign, sectionDefaults } from "@/lib/editorial";
import { StorefrontFooter, StorefrontHeader } from "@/components/storefront/StorefrontHeader";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductDetailModal } from "@/components/storefront/ProductDetailModal";
import {
  castVoteFn,
  getStorefrontCatalog,
  getVoterVotesFn,
  recordProductViewFn,
} from "@/lib/deals.functions";
import { buildCategoryBlocks, HOMEPAGE_SECTION_KEYS, type CategoryItem } from "@/lib/deals-logic";
import { HERO_COLLAGE_IMAGE } from "@/lib/product-images";
import { getOrCreateVoterKey } from "@/lib/voter-key";

const storefrontQueryOptions = queryOptions({
  queryKey: ["storefront-catalog"],
  queryFn: () => getStorefrontCatalog(),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SAVERS HAVEN — Loud Curated Deals & Affiliate Finds" },
      {
        name: "description",
        content:
          "Discover loud tech steals and home workspace finds on Savers Haven. Vote thumbs up or down, inspect full galleries, and click BUY HERE for direct partner deals.",
      },
      { property: "og:title", content: "SAVERS HAVEN — Loud Curated Deals" },
      {
        property: "og:description",
        content:
          "Discover loud tech steals and home workspace finds on Savers Haven. Vote thumbs up or down and grab direct affiliate deals.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(storefrontQueryOptions),
      context.queryClient.ensureQueryData(publicSettings),
    ]),
  component: Index,
});

function Index() {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(storefrontQueryOptions);
  const { data: settings } = useSuspenseQuery(publicSettings);
  const design = readDesign(settings.settings["homepage_design"]);
  const sections = HOMEPAGE_SECTION_KEYS.flatMap((key) => {
    const existing = data.homepageSections.find((item) => item.section_key === key);
    const entry = design.sections[key] ?? (existing ? sectionDefaults(existing) : undefined);
    return entry?.visible ? [{ id: key, design: entry }] : [];
  }).sort((a, b) => a.design.order - b.design.order);
  const castVote = useServerFn(castVoteFn);
  const fetchVoterVotes = useServerFn(getVoterVotesFn);
  const recordView = useServerFn(recordProductViewFn);

  const [voterKey, setVoterKey] = useState("");
  const [userVotes, setUserVotes] = useState<Record<string, "up" | "down">>({});
  const [pendingProductId, setPendingProductId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  useEffect(() => {
    const key = getOrCreateVoterKey();
    setVoterKey(key);
    if (key) {
      void fetchVoterVotes({ data: { voterKey: key } })
        .then((map) => setUserVotes(map))
        .catch(() => {});
    }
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

  const blocks = useMemo(
    () => buildCategoryBlocks(data.categories, data.products),
    [data.categories, data.products],
  );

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
    if (!key) return;
    if (!voterKey) setVoterKey(key);

    const prevCatalog = queryClient.getQueryData(storefrontQueryOptions.queryKey);
    const prevVote = userVotes[productId] ?? null;

    setPendingProductId(productId);

    // Optimistic UI update
    const nextVote = prevVote === voteType ? null : voteType;
    setUserVotes((prev) => {
      const copy = { ...prev };
      if (nextVote) copy[productId] = nextVote;
      else delete copy[productId];
      return copy;
    });

    queryClient.setQueryData(storefrontQueryOptions.queryKey, (old) => {
      if (!old) return old;
      return {
        ...old,
        products: old.products.map((p) => {
          if (p.id !== productId) return p;
          let up = p.thumbs_up;
          let down = p.thumbs_down;
          if (prevVote === voteType) {
            if (voteType === "up") up = Math.max(0, up - 1);
            else down = Math.max(0, down - 1);
          } else if (prevVote === null) {
            if (voteType === "up") up += 1;
            else down += 1;
          } else {
            if (voteType === "up") {
              up += 1;
              down = Math.max(0, down - 1);
            } else {
              down += 1;
              up = Math.max(0, up - 1);
            }
          }
          return { ...p, thumbs_up: up, thumbs_down: down };
        }),
      };
    });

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
      if (prevCatalog) {
        queryClient.setQueryData(storefrontQueryOptions.queryKey, prevCatalog);
      }
      setUserVotes((prev) => {
        const copy = { ...prev };
        if (prevVote) copy[productId] = prevVote;
        else delete copy[productId];
        return copy;
      });
      toast.error("Could not save your vote. Try again.");
    } finally {
      setPendingProductId(null);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <StorefrontHeader />

      {/* Expressive Neo-Brutalist Hero */}
      <section id="top" className="border-b-4 border-ink bg-brand-yellow">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-12">
          <div className="space-y-5 lg:col-span-7">
            <p className="inline-flex items-center gap-2 bg-ink px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-brand-lime">
              <Sparkles className="h-3.5 w-3.5" />
              THE LOUDEST CURATED DEAL BLOG
            </p>

            <h1 className="font-display text-5xl leading-[0.94] tracking-tight uppercase text-ink sm:text-7xl xl:text-8xl">
              SAVERS
              <span className="mt-1 inline-block bg-brand-pink px-3 py-1 text-paper brutal-border-thick brutal-shadow-lg sm:ml-3">
                HAVEN
              </span>
            </h1>

            <p className="max-w-xl bg-paper p-4 text-base font-bold leading-snug text-ink brutal-border brutal-shadow sm:text-lg">
              Hand-picked tech steals &amp; home workspace bargains. Vote thumbs up or down on every
              drop, click any card for full photos, and hit BUY HERE to jump straight to the deal.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild variant="brutalBlack" size="lg" className="text-base">
                <a href="#deals-wall">
                  EXPLORE DEALS
                  <ArrowDown className="h-5 w-5 stroke-[3]" />
                </a>
              </Button>

              <div className="flex items-center gap-2">
                <div className="bg-brand-cyan px-3.5 py-2 font-mono text-xs font-bold uppercase brutal-border brutal-shadow-sm">
                  <span className="block text-lg leading-none">{data.products.length}</span>
                  LIVE DEALS
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative bg-ink p-2.5 brutal-border-thick brutal-shadow-lg">
              <img
                src={HERO_COLLAGE_IMAGE}
                alt="Savers Haven curated tech and home deals collage"
                width={1408}
                height={1024}
                className="aspect-[4/3] w-full object-cover brutal-border"
              />
            </div>
          </div>
        </div>
      </section>

      <main
        id="deals-wall"
        className="mx-auto max-w-[1440px] space-y-10 px-4 py-8 sm:space-y-14 sm:px-6 sm:py-12"
      >
        {sections.map(({ id, design: section }) => {
          const categorySection = section.layout === "categories";
          const products = categorySection ? [] : designProducts(section, data.products);
          if (!categorySection && products.length === 0) return null;
          return (
            <section key={id} className="space-y-5">
              <EditorialHeading design={section} />
              {categorySection ? (
                <CategoryCards
                  catalog={data}
                  design={design}
                  limit={section.limit}
                  headingLevel={3}
                />
              ) : (
                <EditorialLayout design={section}>
                  {products.map((product, index) => (
                    <DiscoveryCard
                      key={product.id}
                      product={product}
                      design={section}
                      rank={section.layout === "ranked" ? index + 1 : undefined}
                    />
                  ))}
                </EditorialLayout>
              )}
            </section>
          );
        })}
        {blocks.length === 0 && <p className="bg-paper p-4 brutal-border">No deals posted yet.</p>}
        {blocks.map((block) => (
          <section
            key={block.blockId}
            id={`cat-${block.blockId}`}
            className="scroll-mt-40 space-y-4"
          >
            <h2 className="bg-brand-cyan p-3 font-display text-xl uppercase brutal-border sm:text-3xl">
              {block.name}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {block.products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  cardStyle={block.cardStyle}
                  userVote={userVotes[product.id] ?? null}
                  isVoting={pendingProductId === product.id}
                  onVote={handleVote}
                  onOpenDetail={(item) => setSelectedProductId(item.id)}
                />
              ))}
            </div>
          </section>
        ))}
      </main>

      <StorefrontFooter />

      {/* Product Detail & Multi-Image Popout Modal */}
      <ProductDetailModal
        product={selectedProduct}
        categoryName={
          selectedProduct ? (categoryMap.get(selectedProduct.category_id)?.name ?? "DEAL") : ""
        }
        userVote={selectedProduct ? (userVotes[selectedProduct.id] ?? null) : null}
        isVoting={selectedProduct ? pendingProductId === selectedProduct.id : false}
        onClose={() => setSelectedProductId(null)}
        onVote={handleVote}
      />
    </div>
  );
}
