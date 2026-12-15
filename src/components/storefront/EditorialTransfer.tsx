import { useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Flame, Pause, Play, Sparkles, ThumbsDown } from "lucide-react";
import type { ProductItem } from "@/lib/deals-logic";
import { ImageSticker } from "./ImageSticker";
import { EditorialProductPhoto } from "./EditorialProductPhoto";

type Direction = "up" | "down";
type Vote = { up: number; down: number; direction: Direction | null };

export function EditorialStage({ products }: { products: ProductItem[] }) {
  const target = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const still = Boolean(reducedMotion || paused);
  const { scrollYProgress } = useScroll({ target, offset: ["start start", "end start"] });
  const copyY = useTransform(scrollYProgress, [0, 1], [0, 35]);
  const imageY = useTransform(scrollYProgress, [0, 1], [0, 90]);
  const pieces = products.filter((product) => product.primary_image_url).slice(0, 3);

  return (
    <section
      className="transfer-stage"
      ref={target}
      data-still={still || undefined}
      aria-labelledby="transfer-stage-title"
    >
      <div className="transfer-dotfield" aria-hidden />
      <motion.div className="transfer-stage-copy" style={{ y: still ? 0 : copyY }}>
        <p className="transfer-kicker">
          <Sparkles size={16} aria-hidden /> The Savers Haven edit
        </p>
        <h1 id="transfer-stage-title">
          <span>Find something</span>
          <span className="transfer-hero-word">worth</span>
          <span>
            sharing<span className="transfer-hero-point">.</span>
          </span>
        </h1>
        <p className="transfer-deck">
          Discover the clever, the curious and the unexpectedly useful. Shop the finds or put your
          favorites to a vote.
        </p>
        <div className="transfer-stage-actions">
          <a className="transfer-pill" data-tone="lime" href="#deals-wall">
            Discover finds <ArrowRight size={20} aria-hidden />
          </a>
          {products.length >= 2 && (
            <a className="transfer-pill" data-tone="quiet" href="#transfer-debate">
              Play Hot or Not
            </a>
          )}
        </div>
        {!reducedMotion && (
          <button
            type="button"
            className="transfer-motion-control"
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />} Pause hero
            motion
          </button>
        )}
      </motion.div>
      {pieces.length > 0 && (
        <motion.div
          className="transfer-collage"
          style={{ y: still ? 0 : imageY }}
          aria-label="Shop the edit"
        >
          {pieces.map((product, index) => (
            <Link
              key={product.id}
              className="transfer-print"
              data-print={index + 1}
              to="/deals/$slug"
              params={{ slug: product.slug }}
            >
              <div className="transfer-print-photo photo-sticker-anchor">
                <EditorialProductPhoto
                  reference={product.primary_image_url}
                  alt=""
                  width={816}
                  height={816}
                  sizes="(max-width: 600px) 54vw, 310px"
                  loading={index === 0 ? "eager" : "lazy"}
                  decoding="async"
                />
                {index === 0 && <ImageSticker kind="heart" side="left" />}
              </div>
              <span>
                {product.title} <ArrowUpRight size={15} aria-hidden />
              </span>
            </Link>
          ))}
          <span className="transfer-stage-note" aria-hidden>
            worth a second look
          </span>
        </motion.div>
      )}
    </section>
  );
}

export function EditorialDebate({
  products,
  votes,
  pending,
  onVote,
}: {
  products: ProductItem[];
  votes: Record<string, Vote>;
  pending: boolean;
  onVote: (product: ProductItem, direction: Direction) => void;
}) {
  const [pair, setPair] = useState(0);
  const reducedMotion = useReducedMotion();
  const choices = products.filter((product) => product.primary_image_url).slice(0, 6);
  const pairs = Math.floor(choices.length / 2);
  const index = pairs ? (pair % pairs) * 2 : 0;
  if (!choices[index] || !choices[index + 1]) return null;
  const contenders = choices.slice(index, index + 2);

  return (
    <section
      id="transfer-debate"
      className="transfer-debate"
      aria-labelledby="transfer-debate-title"
    >
      <p className="transfer-kicker">
        <Flame size={16} aria-hidden /> The shopping debate
      </p>
      <h2 id="transfer-debate-title">
        Hot or <span>not?</span>
      </h2>
      <p className="transfer-deck">Would you actually buy it?</p>
      <p className="sr-only" role="status">
        {contenders.map(({ title }) => title).join(" and ")}
      </p>
      <div className="transfer-contenders">
        {contenders.map((product, contender) => {
          const current = votes[product.id];
          const up = current?.up ?? product.thumbs_up;
          const down = current?.down ?? product.thumbs_down;
          const total = up + down;
          const hot = total ? Math.round((up / total) * 100) : 0;
          return (
            <motion.article
              key={product.id}
              className="transfer-contender"
              initial={reducedMotion ? false : { opacity: 0.78, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ amount: 0.2, once: true }}
              transition={{ type: "spring", stiffness: 220, damping: 22 }}
            >
              <div className="transfer-contender-image photo-sticker-anchor">
                <EditorialProductPhoto
                  reference={product.primary_image_url}
                  alt=""
                  width={816}
                  height={816}
                  sizes="(max-width: 650px) 84vw, 450px"
                  loading="lazy"
                  decoding="async"
                />
                <span className="transfer-contender-number">Contender {contender + 1}</span>
                <h3>
                  <Link to="/deals/$slug" params={{ slug: product.slug }}>
                    {product.title}
                  </Link>
                </h3>
              </div>
              <div className="transfer-contender-body">
                {total > 0 ? (
                  <>
                    <p>
                      {hot}% say Hot{" "}
                      <span>
                        {total} {total === 1 ? "vote" : "votes"}
                      </span>
                    </p>
                    <meter
                      min={0}
                      max={100}
                      value={hot}
                      aria-label={`${product.title}: percentage voting Hot`}
                    />
                  </>
                ) : (
                  <p>No votes yet</p>
                )}
                <div
                  className="transfer-vote-pills"
                  role="group"
                  aria-label={`Vote on ${product.title}`}
                >
                  <button
                    type="button"
                    className="transfer-pill"
                    data-tone="lime"
                    disabled={pending}
                    aria-label={`Hot: ${product.title}`}
                    aria-pressed={current?.direction === "up"}
                    onClick={() => onVote(product, "up")}
                  >
                    <Flame size={18} aria-hidden /> Hot
                  </button>
                  <button
                    type="button"
                    className="transfer-pill"
                    data-tone="quiet"
                    disabled={pending}
                    aria-label={`Not: ${product.title}`}
                    aria-pressed={current?.direction === "down"}
                    onClick={() => onVote(product, "down")}
                  >
                    <ThumbsDown size={17} aria-hidden /> Not
                  </button>
                </div>
              </div>
            </motion.article>
          );
        })}
        <span className="transfer-vs" aria-hidden>
          VS
        </span>
      </div>
      {pairs > 1 && (
        <button
          type="button"
          className="transfer-pill transfer-next"
          data-tone="cyan"
          onClick={() => setPair(pair + 1)}
        >
          Next matchup <ArrowRight size={19} aria-hidden />
        </button>
      )}
    </section>
  );
}
