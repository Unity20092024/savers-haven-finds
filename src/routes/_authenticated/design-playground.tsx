import { ArrowUpRight } from "lucide-react";
import { DiscoveryHero, DiscoveryIntro } from "@/components/storefront/DiscoveryLanding";
import { StorefrontHeader, StorefrontFooter } from "@/components/storefront/StorefrontHeader";
import { PersonalityQuiz } from "@/components/articles/PersonalityQuiz";
import type { PersonalityQuiz as Quiz } from "@/lib/articles";
import { ArticleCard } from "@/components/articles/ArticleContent";
import { MatchupBoard, matchupCaption, matchupTile } from "@/components/community/MatchupBoard";
import { resolveProductImage } from "@/lib/product-images";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { DiscoveryCard, type CardRefinement } from "@/components/storefront/Discovery";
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
  const design = query.data?.design;
  const homeCategory = query.data?.categories.find(({ slug }) => slug.includes("home"));
  return (
    <div className="landing-page min-h-screen bg-background text-foreground">
      <StorefrontHeader />
      <main>
        <div className="landing-shell">
          <DiscoveryHero />
          <DiscoveryIntro
            promotions={design?.editorialPromotions}
            collections={design?.discoveryCollections}
            homeHref={homeCategory ? `/categories/${homeCategory.slug}` : undefined}
          />
        </div>
        <div id="deals-wall" className="design-playground editorial-preview">
          <div className="preview-flow">
            {query.isPending && <p role="status">Checking preview access…</p>}
            {query.isError && <p role="alert">The preview could not be loaded.</p>}
            {query.data === null && (
              <p role="alert">This playground is available to staging administrators.</p>
            )}
            {query.data && <Concepts catalog={query.data} />}
          </div>
        </div>
      </main>
      <StorefrontFooter />
    </div>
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
          ...(variant === "signature" || (variant === "photo" && index === 0)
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
  const first = products[0];
  if (!first) return <p>No published products are available for this preview.</p>;
  const poll = catalog.activities.find(
    (activity) => activity.kind === "poll" && !activity.poll_format,
  );
  const quiz = catalog.activities.find((activity) => activity.kind === "quiz");
  const matchup = catalog.activities.find(
    (activity) => activity.poll_format === "versus" || activity.poll_format === "either-or",
  );
  const matchupOptions = matchup
    ? matchup.options.slice(0, 2).map((label, index) => ({
        label,
        image: matchup.option_images?.[index],
        href: `/community?activity=${matchup.id}`,
      }))
    : products.slice(1, 3).map((product) => ({
        label: product.title,
        image: product.primary_image_url,
        href: `/deals/${product.slug}`,
      }));

  return (
    <>
      <p className="preview-status">
        Protected design preview ·{" "}
        {isIsolated
          ? "Isolated catalog and engagement data"
          : "Published catalog · temporary preview votes"}
      </p>
      <section
        className="sample-section sample-signature"
        data-surface="foundation"
        aria-labelledby="sample-signature-heading"
      >
        <PreviewHeading id="sample-signature-heading" title="Featured discovery" href="/deals" />
        {draw(first, "signature")}
      </section>
      {products.length > 1 && (
        <section
          className="sample-section sample-grid"
          data-surface="midnight"
          aria-labelledby="sample-mini-heading"
        >
          <PreviewHeading
            id="sample-mini-heading"
            title="Worth a closer look"
            word="DISCOVER"
            href="/deals"
          />
          <div className="sample-mini-grid">
            {products
              .slice(1, 5)
              .map((product, index) => draw(product, index < 2 ? "medium" : "tilted", index))}
          </div>
        </section>
      )}
      {products.length > 5 && (
        <section
          className="sample-section sample-spotlight"
          data-surface="foundation"
          aria-labelledby="sample-spotlight-heading"
        >
          <PreviewHeading id="sample-spotlight-heading" title="In the spotlight" href="/deals" />
          <div className="spotlight-list">
            {products.slice(5, 8).map((product, index) => draw(product, "spotlight", index))}
          </div>
        </section>
      )}
      {products.length > 8 && (
        <section
          className="sample-section sample-photo"
          data-surface="plum"
          aria-labelledby="sample-photo-heading"
        >
          <PreviewHeading
            id="sample-photo-heading"
            title="The editorial edit"
            word="PICKS"
            href="/deals"
          />
          <div className="sample-photo-grid">
            {products.slice(8, 10).map((product, index) => draw(product, "photo", index))}
          </div>
          {catalog.editorial.articles.length > 0 && (
            <div className="sample-article-grid" aria-label="Articles">
              {catalog.editorial.articles.map((article) => (
                <ArticleCard
                  key={article.slug}
                  article={article}
                  globals={catalog.editorial.defaults}
                  refinement
                />
              ))}
            </div>
          )}
        </section>
      )}
      <section
        className="sample-section sample-engage"
        data-surface="midnight"
        aria-labelledby="sample-community-heading"
      >
        <PreviewHeading
          id="sample-community-heading"
          title="Have your say"
          word="COMMUNITY"
          href="/community"
        />
        <div className="sample-engage-grid">
          {matchupOptions.length === 2 && (
            <section className="sample-matchup" aria-labelledby="sample-matchup-heading">
              <div className="sample-matchup-heading">
                <h3 id="sample-matchup-heading">{matchup?.title ?? "Pick your side"}</h3>
                <div className="sample-matchup-switch" role="group" aria-label="Matchup artwork">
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
                <MatchupPreviewChoice {...matchupOptions[0]!} />
                <MatchupPreviewChoice {...matchupOptions[1]!} />
              </MatchupBoard>
            </section>
          )}
          <section className="sample-quiz" aria-label="Discovery quiz">
            {quiz ? (
              <>
                <p className="refinement-category">Quiz</p>
                <h3>{quiz.title}</h3>
                <p>{quiz.prompt}</p>
                <a className="preview-action" href={`/community?activity=${quiz.id}`}>
                  Take the quiz
                </a>
              </>
            ) : (
              <>
                <p className="preview-quiz-note">Preview quiz</p>
                <PersonalityQuiz quiz={discoveryQuiz} preview />
              </>
            )}
          </section>
          {poll && (
            <section className="sample-quiz sample-poll" aria-label="Community poll">
              <p className="refinement-category">Poll</p>
              <h3>{poll.title}</h3>
              <p>{poll.prompt}</p>
              <a className="preview-action" href={`/community?activity=${poll.id}`}>
                See the poll
              </a>
            </section>
          )}
        </div>
      </section>
      {products.length > 10 && (
        <section
          className="sample-section sample-compact"
          data-surface="foundation"
          aria-labelledby="sample-compact-heading"
        >
          <PreviewHeading id="sample-compact-heading" title="More to discover" href="/deals" />
          <div className="sample-mini-grid">
            {products.slice(10, 16).map((product, index) => draw(product, "compact", index))}
          </div>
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
    </>
  );
}

function PreviewHeading({
  id,
  title,
  word,
  href,
}: {
  id: string;
  title: string;
  word?: string;
  href: string;
}) {
  return (
    <div className="preview-section-heading">
      {word && (
        <span className="preview-heading-word" aria-hidden>
          {word}
        </span>
      )}
      <h2 id={id}>{title}</h2>
      <a href={href}>
        See all <ArrowUpRight size={16} aria-hidden />
      </a>
    </div>
  );
}

function MatchupPreviewChoice({
  label,
  image,
  href,
}: {
  label: string;
  image: string | undefined;
  href: string;
}) {
  return (
    <a className={matchupTile + " block"} href={href}>
      {image && (
        <img
          src={resolveProductImage(image)}
          alt=""
          loading="lazy"
          className="aspect-square w-full rounded-lg object-contain"
          width={320}
          height={320}
        />
      )}
      <span className={matchupCaption}>{label}</span>
    </a>
  );
}

const desk = "24107f42-5bfd-49af-96c7-c063eac1bb5c";
const home = "5ca4df37-c54d-4533-8b17-e1385908e270";
const discoveryQuiz: Quiz = {
  kind: "personality",
  quizId: "ca5bc992-c150-49b6-bca4-22ad58a721da",
  questions: [
    {
      prompt: "What would you upgrade first?",
      options: [
        { title: "My desk setup", weights: { [desk]: 1 } },
        { title: "My favorite corner", weights: { [home]: 1 } },
      ],
    },
  ],
  outcomes: [
    {
      id: desk,
      title: "The desk curator",
      description: "Your next find belongs within reach of your keyboard.",
    },
    {
      id: home,
      title: "The comfort collector",
      description: "You look for small upgrades that make home feel more like you.",
    },
  ],
};
