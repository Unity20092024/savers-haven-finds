import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpenText, Flame, Minus, Plus, UserRound } from "lucide-react";
import { ImageSticker } from "@/components/storefront/ImageSticker";
import {
  applyAppearance,
  articleAppearance,
  articlePalettes,
  headings,
  readableColor,
  readingTime,
  type Appearance,
  type Article,
  type ArticleBlock,
  type ArticleGlobal,
  type ArticleInput,
} from "@/lib/articles";

function dateParts(date: string) {
  const value = new Date(date);
  return {
    short: new Intl.DateTimeFormat("en-US", {
      month: "2-digit",
      day: "2-digit",
      timeZone: "UTC",
    }).format(value),
    iso: date,
  };
}

function TopicBadge({ topic, appearance }: { topic: string; appearance: Appearance }) {
  if (!topic || !appearance.badgeVisible) return null;
  const bg = appearance.badgeColor ?? "#c1ff2d";
  return (
    <span
      data-badge-style={appearance.badgeStyle}
      className={`article-topic editorial-topic ${appearance.badgeSide === "right" ? "article-topic-right" : ""}`}
      style={{ background: bg, color: readableColor(bg, appearance.badgeTextColor) }}
    >
      {topic}
    </span>
  );
}

function ArticlePhoto({
  article,
  appearance,
  overlay,
}: {
  article: Pick<ArticleInput, "image_url" | "image_alt" | "topic">;
  appearance: Appearance;
  overlay?: string;
}) {
  if (!article.image_url) return null;
  return (
    <div className="relative isolate overflow-hidden rounded-lg">
      <img
        src={article.image_url}
        alt={article.image_alt}
        loading="lazy"
        width={1200}
        height={750}
        className="aspect-[16/10] w-full object-cover"
      />
      <ImageSticker
        kind={appearance.sticker}
        side={appearance.stickerSide}
        size={appearance.stickerSize}
      />
      <TopicBadge topic={article.topic} appearance={appearance} />
      {overlay && (
        <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black to-black/55 px-4 pb-8 pt-4 font-sans text-2xl font-bold text-white">
          {overlay}
        </span>
      )}
    </div>
  );
}

type CardArticle = Pick<
  ArticleInput,
  | "slug"
  | "title"
  | "excerpt"
  | "topic"
  | "image_url"
  | "image_alt"
  | "author_name"
  | "published_at"
> & {
  appearance: unknown;
  view_count: number;
};
export function ArticleCard({
  article,
  globals,
  lead = false,
}: {
  article: CardArticle;
  globals: ArticleGlobal;
  lead?: boolean;
}) {
  const appearance = applyAppearance(
    {
      slug: article.slug,
      appearance: articleAppearance.safeParse(article.appearance).data ?? {},
    },
    globals,
  );
  const date = article.published_at ? dateParts(article.published_at) : null;
  const overlay = appearance.cardLayout === "overlay" && article.image_url;
  return (
    <article
      className={`min-w-0 rounded-lg border border-ink/20 bg-paper ${lead ? "sm:col-span-2" : ""}`}
    >
      <Link
        to="/articles/$slug"
        params={{ slug: article.slug }}
        className={`grid h-full gap-2 p-3 focus-visible:outline-offset-4 ${appearance.cardLayout === "horizontal" ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center" : ""}`}
      >
        <ArticlePhoto article={article} appearance={appearance} />
        <div
          className={`min-w-0 ${overlay ? "relative z-10 -mt-14 self-end bg-black/85 p-3 text-white" : ""}`}
        >
          <h2
            className={`wrap-anywhere font-sans font-bold leading-tight ${lead ? "text-2xl sm:text-4xl" : "text-xl"}`}
          >
            {article.title}
          </h2>
          {lead && article.excerpt && <p className="mt-2 line-clamp-2">{article.excerpt}</p>}
          <p className="mt-2 text-xs font-bold">
            {article.author_name}
            {date && (
              <>
                {" "}
                · <time dateTime={date.iso}>{date.short}</time>
              </>
            )}
          </p>
        </div>
      </Link>
    </article>
  );
}

function ArticleInformation({
  article,
  design,
  views,
}: {
  article: ArticleInput;
  design: Appearance;
  views: number;
}) {
  const bg = design.stripBackground ?? articlePalettes.Stone;
  const text = readableColor(bg, design.stripText);
  const date = article.published_at ? dateParts(article.published_at) : null;
  return (
    <div
      role="group"
      aria-label="Article information"
      className="article-information flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg px-4 py-3.5 text-base font-semibold sm:px-5"
      style={{ background: bg, color: text }}
    >
      <span className="flex min-w-0 basis-full items-center gap-3 sm:basis-auto">
        {article.author_avatar_url ? (
          <img
            src={article.author_avatar_url}
            alt=""
            width={44}
            height={44}
            className="size-11 rounded-full object-cover"
          />
        ) : (
          <span className="grid size-11 place-items-center rounded-full bg-brand-yellow text-ink">
            <UserRound size={18} aria-hidden />
          </span>
        )}
        <strong className="min-w-0 wrap-anywhere text-lg font-bold leading-tight">
          {article.author_name}
        </strong>
      </span>
      <span className="whitespace-nowrap">{readingTime(article.blocks)} Min Read</span>
      {date && <time dateTime={date.iso}>{date.short}</time>}
      <span
        className="inline-flex items-center gap-2 tabular-nums"
        role="group"
        aria-label={`${views} ${views === 1 ? "view" : "views"}`}
      >
        <svg
          aria-hidden="true"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill={readableColor(bg, design.eyeColor)}
        >
          <path
            fillRule="evenodd"
            d="M1 12c2.6-4.6 6.7-7 11-7s8.4 2.4 11 7c-2.6 4.6-6.7 7-11 7S3.6 16.6 1 12Zm11 3.8a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6Z"
          />
        </svg>
        {new Intl.NumberFormat("en-US").format(views)}
      </span>
      {design.showFlame && (
        <span className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-paper">
          <Flame aria-hidden size={25} fill="#e32122" color="#b61123" />
        </span>
      )}
    </div>
  );
}

function Contents({ blocks, design }: { blocks: ArticleBlock[]; design: Appearance }) {
  const [expanded, setExpanded] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const entries = headings(blocks);
  if (!design.contentsVisible || !entries.length) return null;
  const bg = design.contentsBackground ?? articlePalettes.Stone;
  const fg = readableColor(bg, design.contentsText);
  const accent = readableColor(bg, design.contentsAccent ?? "#ffdc47");
  return (
    <nav
      aria-label="Article contents"
      className="article-raised p-4 sm:p-5"
      style={{
        background: bg,
        color: fg,
        borderColor: design.contentsBorder ?? "#740fb1",
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-xl uppercase">
          <BookOpenText size={25} color={accent} aria-hidden />
          Contents
        </h2>
        <button
          type="button"
          className="grid size-10 place-items-center"
          aria-expanded={!minimized}
          aria-label={minimized ? "Expand contents" : "Minimize contents"}
          onClick={() => setMinimized(!minimized)}
        >
          {minimized ? <Plus size={20} aria-hidden /> : <Minus size={20} aria-hidden />}
        </button>
      </div>
      {!minimized && (
        <>
          <ul className="list-disc space-y-2 pl-5 pt-3">
            {entries.slice(0, expanded ? entries.length : 5).map(({ text, id }) => (
              <li key={id}>
                <a href={`#${id}`} className="underline underline-offset-4">
                  {text}
                </a>
              </li>
            ))}
          </ul>
          {entries.length > 5 && (
            <button
              type="button"
              className="mt-3 min-h-9 font-bold underline"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Show Less" : "View All Contents"}
            </button>
          )}
        </>
      )}
    </nav>
  );
}

function Quote({ block }: { block: Extract<ArticleBlock, { kind: "quote" }> }) {
  const raised = block.style === "raised";
  const background = block.background ?? articlePalettes.Stone;
  return (
    <figure
      data-quote={block.style}
      className={`my-7 px-4 py-6 text-center ${raised ? "article-raised" : "bg-transparent"}`}
      style={
        raised
          ? {
              background,
              borderColor: block.border ?? "#8c41d8",
              color: readableColor(background, block.foreground),
            }
          : undefined
      }
    >
      <div
        aria-hidden
        className="font-display text-6xl leading-[.7]"
        style={{ color: block.accent ?? "#e73337" }}
      >
        “
      </div>
      <blockquote className="mx-auto max-w-[34ch] whitespace-pre-wrap wrap-anywhere font-sans text-2xl font-bold leading-tight sm:text-4xl">
        {block.text}
      </blockquote>
      {block.attribution && (
        <figcaption className="pt-4 text-sm font-bold">{block.attribution}</figcaption>
      )}
    </figure>
  );
}

export function ArticleContent({
  article,
  globals,
  preview = false,
  views = 0,
}: {
  article: ArticleInput | Article;
  globals: ArticleGlobal;
  preview?: boolean;
  views?: number;
}) {
  const look = applyAppearance(article, globals);
  return (
    <article className="mx-auto w-full max-w-[76ch] space-y-6">
      {!preview && (
        <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-sm font-bold">
          <Link to="/" className="underline">
            Home
          </Link>
          <span aria-hidden>›</span>
          <Link to="/articles" className="underline">
            Articles
          </Link>
        </nav>
      )}
      {article.topic && look.badgeVisible && (
        <p className="text-sm font-bold uppercase tracking-wide">{article.topic}</p>
      )}
      {preview ? (
        <h2 className="wrap-anywhere font-sans text-4xl font-bold leading-tight">
          {article.title || "Article title"}
        </h2>
      ) : (
        <h1 className="wrap-anywhere font-display text-[clamp(2rem,6.4vw,5.3rem)] leading-[.95] tracking-[-.055em]">
          {article.title}
        </h1>
      )}
      {article.excerpt && <p className="text-lg leading-relaxed">{article.excerpt}</p>}
      <ArticleInformation article={article} design={look} views={views} />
      <ArticlePhoto article={article} appearance={look} />
      {article.blocks[0]?.kind === "paragraph" && (
        <p className="whitespace-pre-wrap wrap-anywhere text-lg leading-relaxed">
          {article.blocks[0].text}
        </p>
      )}
      <Contents blocks={article.blocks} design={look} />
      {article.blocks.map((block, index) => {
        if (block.kind === "heading")
          return (
            <h2
              key={index}
              id={`section-${index + 1}`}
              className="scroll-mt-32 wrap-anywhere font-sans text-3xl font-bold"
            >
              {block.text}
            </h2>
          );
        if (block.kind === "paragraph")
          return index === 0 ? null : (
            <p key={index} className="whitespace-pre-wrap wrap-anywhere leading-relaxed">
              {block.text}
            </p>
          );
        if (block.kind === "quote") return <Quote key={index} block={block} />;
        if (block.kind === "image")
          return (
            <img
              loading="lazy"
              key={index}
              src={block.url}
              alt={block.alt}
              width={1200}
              height={750}
              className="h-auto w-full rounded-lg"
            />
          );
        return (
          <Link
            key={index}
            to="/deals/$slug"
            params={{ slug: block.slug }}
            className="inline-flex rounded-md bg-brand-yellow px-4 py-3 font-bold underline"
          >
            {block.text}
          </Link>
        );
      })}
    </article>
  );
}
