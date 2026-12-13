import { ActivityEntry, MatchupChoices } from "@/components/community/ActivityParticipation";
import { SharingActions } from "@/components/storefront/SharingActions";
import { ArrowUpRight } from "lucide-react";
import { DiscoveryHero, DiscoveryIntro } from "@/components/storefront/DiscoveryLanding";
import { StorefrontHeader, StorefrontFooter } from "@/components/storefront/StorefrontHeader";
import { PersonalityQuiz } from "@/components/articles/PersonalityQuiz";
import type { PersonalityQuiz as Quiz } from "@/lib/articles";
import { ArticleCard } from "@/components/articles/ArticleContent";
import { OpenMatchupPreview } from "@/components/community/OpenMatchupPreview";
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
            {query.data && (
              <Concepts
                catalog={query.data}
                onParticipation={async () => {
                  await query.refetch();
                }}
              />
            )}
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

function Concepts({
  catalog,
  onParticipation,
}: {
  catalog: Catalog;
  onParticipation: () => Promise<void>;
}) {
  const { design, categories, products, isIsolated } = catalog;
  const [pending, setPending] = useState(false);
  const [votes, setVotes] = useState<Record<string, Votes>>({});
  const [selected, setSelected] = useState<ProductItem | null>(null);
  const [separator, setSeparator] = useState<"VS" | "OR">();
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
          ...(variant === "signature" ||
          ((variant === "photo" || variant === "open-photo") && index === 0)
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
  const matchupOptions = products.slice(1, 3).map((product, index) => ({
    label: product.title,
    image: product.primary_image_url,
    href: `/deals/${product.slug}`,
    appearance: {
      ...(index === 0 ? { sticker: "heart" as const, stickerSide: "left" as const } : {}),
      ...appearance(product),
    },
  }));
  const matchupVotes =
    matchup?.options.map(
      (_, index) =>
        catalog.rollup.find((row) => row.activity_id === matchup.id && row.choice === index + 1)
          ?.votes ?? 0,
    ) ?? [];
  const matchupSeparator = separator ?? (matchup?.poll_format === "versus" ? "VS" : "OR");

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
          className="sample-section sample-grid open-editorial-section"
          aria-labelledby="sample-mini-heading"
        >
          <PreviewHeading
            id="sample-mini-heading"
            title="Worth a closer look"
            word="DISCOVER"
            href="/deals"
          />
          <div className="open-photo-grid">
            {products.slice(1, 5).map((product, index) => draw(product, "open-photo", index))}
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
        className="sample-section sample-engage open-editorial-section"
        aria-labelledby="sample-community-heading"
      >
        <PreviewHeading
          id="sample-community-heading"
          title="Have your say"
          word="COMMUNITY"
          href="/community"
        />
        <div className="sample-engage-grid">
          {(matchup || matchupOptions.length === 2) && (
            <section className="sample-matchup" aria-labelledby="sample-matchup-heading">
              <div className="sample-matchup-heading">
                <h3 id="sample-matchup-heading">
                  {matchup?.prompt ||
                    matchup?.title ||
                    "One spot on your desk. Which find gets it?"}
                </h3>
                <div className="sample-matchup-switch" role="group" aria-label="Matchup artwork">
                  {(["OR", "VS"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={mode === matchupSeparator}
                      onClick={() => setSeparator(mode)}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
              {matchup ? (
                <>
                  {catalog.canVoteInMatchup ? (
                    <ActivityEntry
                      key={matchup.id}
                      id={matchup.id}
                      kind={matchup.kind}
                      options={matchup.options}
                      choices={
                        <MatchupChoices
                          activity={matchup}
                          votes={matchupVotes}
                          interactive
                          open
                          separator={matchupSeparator}
                        />
                      }
                      onDone={onParticipation}
                    />
                  ) : (
                    <MatchupChoices
                      activity={matchup}
                      votes={matchupVotes}
                      open
                      separator={matchupSeparator}
                    />
                  )}
                  <PreviewMatchupSharing activityId={matchup.id} title={matchup.title} />
                </>
              ) : (
                <OpenMatchupPreview
                  choices={[matchupOptions[0]!, matchupOptions[1]!]}
                  separator={matchupSeparator}
                />
              )}
            </section>
          )}
          <section className="sample-quiz" aria-label="Discovery quiz">
            <p className="preview-quiz-note">Preview quiz</p>
            <PersonalityQuiz
              quiz={{
                ...discoveryQuiz,
                coverImage: products[3]?.primary_image_url || undefined,
                questions: discoveryQuiz.questions.map((question) => ({
                  ...question,
                  options: question.options.map((option, index) => ({
                    ...option,
                    image: products[index + 1]?.primary_image_url || undefined,
                  })),
                })),
              }}
              preview
            />
            {quiz && (
              <a className="preview-action" href={`/community?activity=${quiz.id}`}>
                Play {quiz.title}
              </a>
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

function PreviewMatchupSharing({ activityId, title }: { activityId: string; title: string }) {
  const [url, setUrl] = useState("");
  useEffect(
    () => setUrl(new URL(`/community?activity=${activityId}`, window.location.href).href),
    [activityId],
  );
  return url ? <SharingActions url={url} title={title} /> : null;
}

const desk = "24107f42-5bfd-49af-96c7-c063eac1bb5c";
const home = "5ca4df37-c54d-4533-8b17-e1385908e270";
const discoveryQuiz: Quiz = {
  kind: "personality",
  quizId: "ca5bc992-c150-49b6-bca4-22ad58a721da",
  title: "What’s going in your cart?",
  intro: "You’ve got $100 to spoil yourself. Where are you headed first?",
  sticker: "heart-eyes",
  questions: [
    {
      prompt: "What would you upgrade first?",
      options: [
        { title: "My desk setup", emoji: "⚡", weights: { [desk]: 1 } },
        { title: "My favorite corner", emoji: "✨", weights: { [home]: 1 } },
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
