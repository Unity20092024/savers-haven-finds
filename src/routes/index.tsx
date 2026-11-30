import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, Lock, Sparkles, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductDetailModal } from "@/components/storefront/ProductDetailModal";
import { castVoteFn, getStorefrontCatalog, getVoterVotesFn } from "@/lib/deals.functions";
import {
  buildCategoryBlocks,
  type CardStyle,
  type CategoryItem,
  type ProductItem,
} from "@/lib/deals-logic";
import { HERO_COLLAGE_IMAGE } from "@/lib/product-images";
import { getOrCreateVoterKey } from "@/lib/voter-key";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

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
  loader: ({ context }) => context.queryClient.ensureQueryData(storefrontQueryOptions),
  component: Index,
});

const SECTION_HEADER_STYLES: Record<
  CardStyle,
  { wrapper: string; num: string; title: string; tag: string; count: string }
> = {
  "acid-block": {
    wrapper: "bg-brand-yellow brutal-border-thick brutal-shadow-lg brutal-dots",
    num: "bg-ink text-brand-yellow",
    title: "text-ink",
    tag: "bg-paper text-ink brutal-border",
    count: "bg-brand-lime text-ink brutal-border",
  },
  "zine-cutout": {
    wrapper: "bg-ink brutal-border-thick brutal-shadow-lg",
    num: "bg-brand-pink text-paper -rotate-2",
    title: "text-brand-yellow",
    tag: "bg-brand-cyan text-ink brutal-border",
    count: "bg-brand-pink text-paper brutal-border",
  },
  "cyber-grid": {
    wrapper: "bg-brand-cyan brutal-border-thick brutal-shadow-lg",
    num: "bg-ink text-brand-lime",
    title: "text-ink",
    tag: "bg-brand-lime text-ink brutal-border",
    count: "bg-paper text-ink brutal-border",
  },
  "signal-poster": {
    wrapper: "bg-brand-orange brutal-border-thick brutal-shadow-lg",
    num: "bg-paper text-ink",
    title: "text-ink",
    tag: "bg-ink text-brand-yellow",
    count: "bg-brand-yellow text-ink brutal-border",
  },
};

function Index() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data } = useSuspenseQuery(storefrontQueryOptions);
  const castVote = useServerFn(castVoteFn);
  const fetchVoterVotes = useServerFn(getVoterVotesFn);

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

    // Complete post-OAuth return to /admin if user signed in via Google/Lovable
    const target = window.sessionStorage.getItem("sh_post_auth");
    if (target === "/admin") {
      void supabase.auth.getUser().then(({ data: authData }) => {
        if (authData.user) {
          window.sessionStorage.removeItem("sh_post_auth");
          void navigate({ to: "/admin" });
        }
      });
    }
  }, [fetchVoterVotes, navigate]);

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

  const totalVotes = useMemo(
    () => data.products.reduce((acc, p) => acc + p.thumbs_up + p.thumbs_down, 0),
    [data.products],
  );

  async function handleVote(productId: string, voteType: "up" | "down") {
    const key = voterKey || getOrCreateVoterKey();
    if (!key) return;
    if (!voterKey) setVoterKey(key);

    const prevCatalog = queryClient.getQueryData<{
      categories: CategoryItem[];
      products: ProductItem[];
    }>(storefrontQueryOptions.queryKey);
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

    queryClient.setQueryData(
      storefrontQueryOptions.queryKey,
      (old: { categories: CategoryItem[]; products: ProductItem[] } | undefined) => {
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
      },
    );

    try {
      const res = await castVote({ data: { productId, voterKey: key, voteType } });
      queryClient.setQueryData(
        storefrontQueryOptions.queryKey,
        (old: { categories: CategoryItem[]; products: ProductItem[] } | undefined) => {
          if (!old) return old;
          return {
            ...old,
            products: old.products.map((p) =>
              p.id === productId
                ? { ...p, thumbs_up: res.thumbsUp, thumbs_down: res.thumbsDown }
                : p,
            ),
          };
        },
      );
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
      {/* Scrolling Neo-Brutalist Ticker */}
      <div className="overflow-hidden border-b-[3px] border-ink bg-ink py-2 text-brand-yellow">
        <div className="brutal-marquee-track font-mono text-xs font-bold uppercase tracking-widest">
          {Array.from({ length: 6 }).map((_, idx) => (
            <span key={idx} className="mx-6 inline-flex items-center gap-3">
              <Zap className="h-3.5 w-3.5 fill-brand-lime text-brand-lime" />
              SAVERS HAVEN — DAILY STEALS &amp; AFFILIATE DROPS
              <span className="bg-brand-pink px-1.5 py-0.5 text-paper">VOTE NOW</span>
              CLICK ANY CARD FOR EXTRA PHOTOS
            </span>
          ))}
        </div>
      </div>

      {/* Sticky Brutalist Navigation */}
      <header className="sticky top-0 z-40 border-b-4 border-ink bg-paper/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#top" className="inline-flex items-center gap-2.5">
            <span className="bg-brand-yellow px-3 py-1 font-display text-xl uppercase tracking-tight text-ink brutal-border brutal-shadow-sm sm:text-2xl">
              SAVERS HAVEN
            </span>
          </a>

          <nav aria-label="Categories" className="hidden items-center gap-2 md:flex">
            {blocks.map((block, index) => (
              <a
                key={block.blockId}
                href={`#cat-${block.blockId}`}
                className={cn(
                  "px-3 py-1.5 font-mono text-xs font-bold uppercase brutal-border brutal-shadow-sm transition-transform hover:-translate-y-0.5",
                  index % 2 === 0
                    ? "bg-brand-cyan text-ink hover:bg-brand-yellow"
                    : "bg-brand-pink text-paper hover:bg-brand-lime hover:text-ink",
                )}
              >
                {block.name}
              </a>
            ))}
          </nav>

          <Button asChild variant="brutalBlack" size="sm">
            <Link to="/admin">
              <Lock className="h-3.5 w-3.5" />
              ADMIN
            </Link>
          </Button>
        </div>
      </header>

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
                <div className="bg-brand-lime px-3.5 py-2 font-mono text-xs font-bold uppercase brutal-border brutal-shadow-sm">
                  <span className="block text-lg leading-none">{totalVotes.toLocaleString()}</span>
                  TOTAL VOTES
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
              <div className="absolute -bottom-3 -left-3 bg-brand-lime px-3 py-1.5 font-display text-sm uppercase text-ink brutal-border brutal-shadow-sm -rotate-2">
                NEW STYLE EVERY 8 CARDS
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category Product Grids — 4 per row, distinct style per 8-card category block */}
      <main id="deals-wall" className="mx-auto max-w-[1440px] space-y-16 px-4 py-12 sm:px-6">
        {blocks.length === 0 ? (
          <div className="bg-paper p-10 text-center brutal-border-thick brutal-shadow-lg">
            <h2 className="font-display text-3xl uppercase">No deals posted yet</h2>
            <p className="mt-2 font-medium text-muted-foreground">
              Sign in to the Admin dashboard to upload your first Savers Haven products.
            </p>
            <Button asChild variant="brutalYellow" size="lg" className="mt-5">
              <Link to="/admin">OPEN ADMIN PANEL</Link>
            </Button>
          </div>
        ) : (
          blocks.map((block, index) => {
            const headerCfg = SECTION_HEADER_STYLES[block.cardStyle];
            return (
              <section
                key={block.blockId}
                id={`cat-${block.blockId}`}
                className="scroll-mt-24 space-y-6"
              >
                {/* Category Divider Banner */}
                <div className={cn("p-5 sm:p-6", headerCfg.wrapper)}>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "inline-block px-2.5 py-1 font-mono text-xs font-bold uppercase",
                            headerCfg.num,
                          )}
                        >
                          CAT {String(index + 1).padStart(2, "0")}
                        </span>
                        <span
                          className={cn(
                            "inline-block px-2.5 py-1 font-mono text-xs font-bold uppercase",
                            headerCfg.count,
                          )}
                        >
                          {block.products.length} DEALS
                        </span>
                      </div>
                      <h2
                        className={cn(
                          "font-display text-3xl leading-none uppercase sm:text-5xl",
                          headerCfg.title,
                        )}
                      >
                        {block.name}
                      </h2>
                    </div>

                    {block.tagline ? (
                      <p
                        className={cn(
                          "max-w-md px-3 py-1.5 font-mono text-xs font-bold uppercase",
                          headerCfg.tag,
                        )}
                      >
                        {block.tagline}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* 4-Cards-Per-Row Grid */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {block.products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      cardStyle={block.cardStyle}
                      userVote={userVotes[product.id] ?? null}
                      isVoting={pendingProductId === product.id}
                      onVote={handleVote}
                      onOpenDetail={(p) => setSelectedProductId(p.id)}
                    />
                  ))}
                </div>
              </section>
            );
          })
        )}
      </main>

      {/* Minimal Neo-Brutalist Footer */}
      <footer className="mt-8 border-t-4 border-ink bg-ink text-paper">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-display text-2xl uppercase text-brand-yellow">SAVERS HAVEN</p>
            <p className="mt-1 max-w-xl font-mono text-xs text-paper/80">
              Affiliate Disclosure: Savers Haven may earn a commission when you purchase through
              BUY HERE partner links at no additional cost to you.
            </p>
          </div>
          <Button asChild variant="brutalYellow" size="sm">
            <Link to="/admin">ADMIN DASHBOARD</Link>
          </Button>
        </div>
      </footer>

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
