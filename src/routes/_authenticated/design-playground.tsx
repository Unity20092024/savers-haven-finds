import { ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ArticleCard } from "@/components/articles/ArticleContent";
import { MatchupBoard, matchupCaption, matchupTile } from "@/components/community/MatchupBoard";
import { resolveProductImage } from "@/lib/product-images";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  DiscoveryCard,
  StorefrontPage,
  type CardRefinement,
} from "@/components/storefront/Discovery";
import { EditorialLayout } from "@/components/storefront/Editorial";
import { ProductDetailModal } from "@/components/storefront/ProductDetailModal";
import { VoteStrip } from "@/components/storefront/VoteStrip";
import { loadDesignPlayground } from "@/lib/design-playground.functions";
import { castVoteFn, getVoterVotesFn } from "@/lib/deals.functions";
import { type ProductItem } from "@/lib/deals-logic";
import { productBuyLabel } from "@/lib/editorial";
import { getOrCreateVoterKey } from "@/lib/voter-key";
import "./design-playground.css";

export const Route = createFileRoute("/_authenticated/design-playground")({
  head: () => ({
    meta: [
      { title: "Private design playground — Savers Haven" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Playground,
});

function Playground() {
  const { user } = Route.useRouteContext();
  const query = useQuery({
    queryKey: ["design-playground", user.id],
    queryFn: () => loadDesignPlayground(),
    retry: false,
  });
  return (
    <StorefrontPage title="Design playground">
      {query.isPending && <p role="status">Checking preview access…</p>}
      {query.isError && <p role="alert">The playground could not be loaded.</p>}
      {query.data === null && (
        <p role="alert">This playground is available to staging administrators.</p>
      )}
      {query.data && <Concepts catalog={query.data} />}
    </StorefrontPage>
  );
}

type Catalog = NonNullable<Awaited<ReturnType<typeof loadDesignPlayground>>>;
type Direction = "up" | "down";
type Votes = { up: number; down: number; direction: Direction | null };

function Concepts({ catalog }: { catalog: Catalog }) {
  const { design, categories, products, isIsolated } = catalog;
  const [pending, setPending] = useState(false);
  const [votes, setVotes] = useState<Record<string, Votes>>({});
  const [selected, setSelected] = useState<ProductItem | null>(null);
  const [comparison, setComparison] = useState(false);
  const [separator, setSeparator] = useState<"VS" | "OR">("OR");
  useEffect(() => {
    if (!isIsolated) return;
    const key = getOrCreateVoterKey();
    if (!key) return;
    let active = true;
    void getVoterVotesFn({ data: { voterKey: key } })
      .then((prior) => {
        if (!active) return;
        setVotes((current) => {
          const next = { ...current };
          for (const product of products) {
            if (!(product.id in next))
              next[product.id] = {
                up: product.thumbs_up,
                down: product.thumbs_down,
                direction: prior[product.id] ?? null,
              };
          }
          return next;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isIsolated, products]);

  async function vote(product: ProductItem, direction: Direction) {
    if (!isIsolated) {
      setVotes((current) => ({
        ...current,
        [product.id]: {
          up: product.thumbs_up,
          down: product.thumbs_down,
          direction: current[product.id]?.direction === direction ? null : direction,
        },
      }));
      return;
    }
    const voterKey = getOrCreateVoterKey();
    if (!voterKey || pending) return;
    setPending(true);
    try {
      const saved = await castVoteFn({
        data: { voterKey, productId: product.id, voteType: direction },
      });
      setVotes((current) => ({
        ...current,
        [product.id]: { up: saved.thumbsUp, down: saved.thumbsDown, direction: saved.userVote },
      }));
    } catch {
      toast.error("Could not save the isolated test vote.");
    } finally {
      setPending(false);
    }
  }

  const topic = (product: ProductItem) =>
    categories.find((category) => category.id === product.category_id)?.name;
  const appearance = (product: ProductItem) => ({
    ...design.categoryAppearance?.[product.category_id],
    ...design.productAppearance?.[product.id],
  });
  const draw = (product: ProductItem, variant: CardRefinement, index = 0) => {
    const actual = votes[product.id];
    const settings = appearance(product);
    const stickers = ["trending", "fire", "heart", "heart-eyes"] as const;
    return (
      <DiscoveryCard
        key={product.id}
        product={product}
        refinement={variant}
        headingLevel={3}
        lead={variant === "signature"}
        appearance={{
          badgeVisible: true,
          ...settings,
          ...(variant === "photo" || variant === "signature"
            ? { sticker: settings.sticker ?? stickers[index % stickers.length] }
            : {}),
        }}
        topic={topic(product)}
        buyLabel={productBuyLabel(design, product.id)}
        {...(variant === "signature" ? { onOpenDetail: setSelected } : {})}
        voting={
          variant === "signature" ? (
            <VoteStrip
              compact
              thumbsUp={actual?.up ?? product.thumbs_up}
              thumbsDown={actual?.down ?? product.thumbs_down}
              userVote={actual?.direction ?? null}
              onVote={(direction) => void vote(product, direction)}
              isPending={pending}
            />
          ) : undefined
        }
      />
    );
  };
  const longest = products.reduce<ProductItem | undefined>(
    (best, product) => (!best || product.title.length > best.title.length ? product : best),
    undefined,
  );
  const first = products[0];
  if (!first) return <p>No published products are available for this preview.</p>;

  return (
    <div className="design-playground space-y-7">
      <p className="max-w-3xl text-sm">
        {isIsolated
          ? "Isolated catalog and engagement data."
          : "Published catalog data. Vote states in this preview are temporary. Product pages use the live store."}
      </p>
      <button
        type="button"
        aria-expanded={comparison}
        aria-controls="playground-comparison"
        className="min-h-11 border-2 border-ink bg-brand-yellow px-3 font-bold"
        onClick={() => setComparison(!comparison)}
      >
        {comparison ? "Hide current layout" : "Compare current and proposed layouts"}
      </button>
      {comparison && (
        <section id="playground-comparison" className="sample-section sample-compare">
          <h2>Below-hero comparison</h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="min-w-0 space-y-4">
              <h3 className="mb-3 font-semibold">Current sections</h3>
              {catalog.current.map(({ key, design: layout, items }) => (
                <div key={key} className="min-w-0 space-y-2">
                  <h4 className="font-display">{layout.title}</h4>
                  <EditorialLayout design={layout} painted>
                    {items.map((product, index) => (
                      <DiscoveryCard
                        key={product.id}
                        product={product}
                        design={layout}
                        lead={layout.layout === "mosaic" && index === 0}
                        topic={topic(product)}
                        appearance={appearance(product)}
                        buyLabel={productBuyLabel(design, product.id)}
                      />
                    ))}
                  </EditorialLayout>
                </div>
              ))}
            </div>
            <div className="min-w-0 space-y-4">
              <h3 className="mb-3 font-semibold">Proposed section rhythm</h3>
              <div className="sample-section sample-signature">{draw(first, "signature")}</div>
              <div className="sample-section sample-mini">
                <h4 className="mb-2 font-display">Mini discoveries</h4>
                <div className="sample-mini-grid">
                  {products.slice(1, 4).map((product, index) => draw(product, "mini", index))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
      <section className="sample-section sample-mini" aria-labelledby="sample-mini-heading">
        <div className="sample-grid-intro">
          <h2 id="sample-mini-heading">
            Small finds. <em>Big personality.</em>
          </h2>
          <Link to="/deals" className="sample-browse">
            Browse all finds <ArrowUpRight size={17} aria-hidden />
          </Link>
        </div>
        <div className="sample-mini-grid">
          {products.slice(0, 6).map((product, index) => draw(product, "mini", index))}
        </div>
      </section>
      <div className="sample-overview">
        <section
          className="sample-section sample-signature"
          aria-labelledby="sample-signature-heading"
        >
          <h2 id="sample-signature-heading">Featured discovery</h2>
          {draw(first, "signature")}
        </section>
        <section className="sample-section sample-photo" aria-labelledby="sample-photo-heading">
          <h2 id="sample-photo-heading">Editor’s photo picks</h2>
          <div className="sample-photo-grid">
            {products.slice(2, 6).map((product, index) => draw(product, "photo", index))}
          </div>
        </section>
        <section
          className="sample-section sample-spotlight"
          aria-labelledby="sample-spotlight-heading"
        >
          <h2 id="sample-spotlight-heading">In the spotlight</h2>
          <div className="grid gap-4">
            {products.slice(6, 9).map((product, index) => draw(product, "spotlight", index))}
          </div>
        </section>
      </div>
      <section className="sample-section sample-articles" aria-labelledby="sample-articles-heading">
        <h2 id="sample-articles-heading">From the editorial desk</h2>
        {catalog.editorial.articles.length ? (
          <div className="sample-article-grid">
            {catalog.editorial.articles.map((article) => (
              <ArticleCard
                key={article.slug}
                article={article}
                globals={catalog.editorial.defaults}
                refinement
              />
            ))}
          </div>
        ) : (
          <p>No articles are published in this environment.</p>
        )}
      </section>
      {products[1] && (
        <section className="sample-section sample-matchup" aria-labelledby="sample-matchup-heading">
          <div className="sample-matchup-heading">
            <h2 id="sample-matchup-heading">Pick your side</h2>
            <div className="sample-matchup-switch" aria-label="Matchup artwork">
              {(["OR", "VS"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={mode === separator}
                  onClick={() => setSeparator(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
          <MatchupBoard separator={separator}>
            <MatchupPreviewChoice product={first} />
            <MatchupPreviewChoice product={products[1]} />
          </MatchupBoard>
        </section>
      )}
      {longest && (
        <section className="sample-section sample-signature" aria-labelledby="sample-long-heading">
          <h2 id="sample-long-heading">Title wrapping</h2>
          <div className="max-w-lg">{draw(longest, "signature", 3)}</div>
        </section>
      )}
      <ProductDetailModal
        product={selected}
        categoryName={selected ? (topic(selected) ?? "") : ""}
        buyLabel={selected ? productBuyLabel(design, selected.id) : "BUY HERE"}
        appearance={selected ? appearance(selected) : undefined}
        isVoting={pending}
        userVote={selected ? (votes[selected.id]?.direction ?? null) : null}
        onClose={() => setSelected(null)}
        onVote={(_, direction) => {
          if (selected) void vote(selected, direction);
        }}
      />
    </div>
  );
}

function MatchupPreviewChoice({ product }: { product: ProductItem }) {
  return (
    <Link className={matchupTile + " block"} to="/deals/$slug" params={{ slug: product.slug }}>
      {product.primary_image_url && (
        <img
          src={resolveProductImage(product.primary_image_url)}
          alt=""
          loading="lazy"
          className="aspect-square w-full rounded-lg object-contain"
          width={320}
          height={320}
        />
      )}
      <span className={matchupCaption}>{product.title}</span>
    </Link>
  );
}
