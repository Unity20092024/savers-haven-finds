import { ArticleActivity } from "@/components/community/ArticleActivity";
import { resolveProductImage } from "@/lib/product-images";
import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpenText, Flame, Heart, Minus, Plus, TrendingUp, UserRound, Zap } from "lucide-react";
import { ImageSticker } from "@/components/storefront/ImageSticker";
import { getArticleProducts } from "@/lib/articles.functions";
import { getOutboundAffiliateHref } from "@/lib/deals-logic";
import { PersonalityQuiz } from "./PersonalityQuiz";
import {
  applyAppearance,
  articleProductSlugs,
  articleAppearance,
  articleFormatLabels,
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
    <div className="photo-sticker-anchor isolate">
      <img
        src={resolveProductImage(article.image_url)}
        alt={article.image_alt}
        loading="lazy"
        width={1200}
        height={750}
        className="aspect-[16/10] w-full rounded-lg object-cover"
      />
      <ImageSticker
        kind={appearance.sticker}
        side={appearance.stickerSide}
        size={appearance.stickerSize}
      />
      <TopicBadge topic={article.topic} appearance={appearance} />
      {overlay && (
        <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black to-black/55 rounded-b-lg px-4 pb-8 pt-4 font-sans text-2xl font-bold text-white">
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
  refinement = false,
}: {
  article: CardArticle;
  globals: ArticleGlobal;
  lead?: boolean;
  refinement?: boolean;
}) {
  const appearance = applyAppearance(
    {
      slug: article.slug,
      appearance: articleAppearance.safeParse(article.appearance).data ?? {},
    },
    globals,
  );
  const date = article.published_at ? dateParts(article.published_at) : null;
  const overlay = !refinement && appearance.cardLayout === "overlay" && article.image_url;
  return (
    <article
      data-article-refinement={refinement || undefined}
      className={`min-w-0 rounded-lg border border-ink/20 bg-paper ${lead ? "sm:col-span-2" : ""}`}
    >
      <Link
        to="/articles/$slug"
        params={{ slug: article.slug }}
        className={`grid h-full gap-2 p-3 focus-visible:outline-offset-4 ${!refinement && appearance.cardLayout === "horizontal" ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center" : ""}`}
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
          {(lead || refinement) && article.excerpt && (
            <p className="mt-2 line-clamp-2">{article.excerpt}</p>
          )}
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
  const icon = design.viewIcon ?? (design.showFlame ? "fire" : "none");
  const emojis = { "heart-eyes": "😍", laugh: "😂", shocked: "😲" };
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
            src={resolveProductImage(article.author_avatar_url)}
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
      {icon !== "none" && (
        <span
          aria-hidden="true"
          className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-paper text-lg text-ink"
        >
          {icon === "fire" ? (
            <Flame size={25} fill="#e32122" color="#b61123" />
          ) : icon === "heart" ? (
            <Heart size={22} fill="#ec2559" color="#a51537" />
          ) : icon === "trending" ? (
            <TrendingUp size={22} color="#b61123" />
          ) : icon === "bolt" ? (
            <Zap size={22} fill="#f6d226" color="#2e2200" />
          ) : (
            emojis[icon]
          )}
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

function Paragraph({
  block,
  lead = false,
}: {
  block: Extract<ArticleBlock, { kind: "paragraph" }>;
  lead?: boolean;
}) {
  const style = block.format;
  const font = {
    body: "var(--font-sans)",
    display: "var(--font-display)",
    mono: "var(--font-mono)",
  };
  return (
    <p
      className={`whitespace-pre-wrap wrap-anywhere leading-relaxed ${lead ? "text-lg" : ""}`}
      style={{
        textAlign: style?.align,
        fontFamily: style?.font ? font[style.font] : undefined,
        fontSize: style?.size,
        fontWeight: style?.bold ? 700 : undefined,
        fontStyle: style?.italic ? "italic" : undefined,
        textDecoration: style?.underline ? "underline" : undefined,
        color: style?.color,
        background: style?.background,
        marginBlockEnd: style?.spacing,
      }}
    >
      {style?.link?.startsWith("https://") ? (
        <a href={style.link} className="underline">
          {block.text}
        </a>
      ) : (
        block.text
      )}
    </p>
  );
}

function Figure({ photo }: { photo: { url: string; alt: string; caption?: string | undefined } }) {
  return (
    <figure className="min-w-0">
      {(photo.url.startsWith("https://") ||
        photo.url.startsWith("storage:products/article-media/")) && (
        <img
          loading="lazy"
          src={resolveProductImage(photo.url)}
          alt={photo.alt}
          width={1200}
          height={750}
          className="h-auto w-full rounded-lg"
        />
      )}
      {photo.caption && (
        <figcaption className="mt-2 text-sm font-semibold">{photo.caption}</figcaption>
      )}
    </figure>
  );
}
function Comparison({ block }: { block: Extract<ArticleBlock, { kind: "comparison" }> }) {
  const id = useId();
  const [split, setSplit] = useState(50);
  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] overflow-hidden bg-paper">
        {[block.before, block.after].map(
          (photo, index) =>
            (photo.url.startsWith("https://") ||
              photo.url.startsWith("storage:products/article-media/")) && (
              <img
                key={index}
                className="absolute inset-0 size-full object-cover"
                src={resolveProductImage(photo.url)}
                alt={photo.alt}
                style={index ? { clipPath: `inset(0 0 0 ${split}%)` } : undefined}
              />
            ),
        )}
      </div>
      <label htmlFor={id} className="block font-bold">
        Before and after · {split}% before
      </label>
      <input
        id={id}
        aria-label="Before and after comparison"
        type="range"
        className="w-full min-h-11"
        value={split}
        onChange={(e) => setSplit(Number(e.target.value))}
      />
      <details>
        <summary className="cursor-pointer py-2 font-bold">View both images</summary>
        <div className="grid grid-cols-2 gap-3">
          <Figure photo={block.before} />
          <Figure photo={block.after} />
        </div>
      </details>
    </div>
  );
}

export function ArticleContent({
  article,
  globals,
  preview = false,
  privatePreview = false,
  views = 0,
  initialProducts,
}: {
  article: ArticleInput | Article;
  globals: ArticleGlobal;
  preview?: boolean;
  privatePreview?: boolean;
  views?: number;
  initialProducts?: Awaited<ReturnType<typeof getArticleProducts>>;
}) {
  const look = applyAppearance(article, globals);
  const slugs = articleProductSlugs(article.blocks);
  const products = useQuery({
    queryKey: ["article-products", slugs],
    queryFn: () => getArticleProducts({ data: slugs }),
    enabled: slugs.length > 0,
    initialData: initialProducts,
    staleTime: 60_000,
  });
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
      {article.appearance.format && article.appearance.format !== "article" && (
        <p className="w-fit border-2 border-ink bg-brand-lime px-2 py-1 font-display">
          {articleFormatLabels[article.appearance.format]}
        </p>
      )}
      {article.blocks[0]?.kind === "paragraph" && <Paragraph block={article.blocks[0]} lead />}
      <Contents blocks={article.blocks} design={look} />
      {article.blocks.map((block, index) => {
        if (block.kind === "activity")
          return (
            <ArticleActivity
              key={`${index}:${block.activityId}`}
              id={block.activityId}
              slug={article.slug}
              preview={preview || privatePreview}
            />
          );
        if (block.kind === "personality")
          return (
            <PersonalityQuiz key={block.quizId} quiz={block} preview={preview || privatePreview} />
          );
        if (block.kind === "heading") {
          const Tag = `h${block.level ?? "2"}` as "h2" | "h3" | "h4" | "h5" | "h6";
          return (
            <Tag
              key={index}
              id={`section-${index + 1}`}
              className="scroll-mt-32 wrap-anywhere font-display text-2xl"
            >
              {block.text}
            </Tag>
          );
        }
        if (block.kind === "paragraph")
          return index === 0 ? null : <Paragraph block={block} key={index} />;
        if (block.kind === "quote") return <Quote key={index} block={block} />;
        if (block.kind === "image") return <Figure key={index} photo={block} />;
        if (block.kind === "gallery")
          return (
            <div key={index} className="grid grid-cols-2 items-start gap-3">
              {block.photos.map((photo, i) => (
                <Figure photo={photo} key={i} />
              ))}
            </div>
          );
        if (block.kind === "divider") return <hr key={index} className="border-t-4 border-ink" />;
        if (block.kind === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={index}
              className={`space-y-2 pl-6 ${block.ordered ? "list-decimal" : "list-disc"}`}
            >
              {block.items.map((value, i) => {
                const item = typeof value === "string" ? { text: value } : value;
                const product = item.product
                  ? products.data?.find(({ slug }) => slug === item.product)
                  : undefined;
                return (
                  <li key={i} className="wrap-anywhere">
                    <p>{item.text}</p>
                    {item.photo && <Figure photo={item.photo} />}
                    {product && <ArticleProductCard slug={product.slug} product={product} />}
                  </li>
                );
              })}
            </Tag>
          );
        }
        if (block.kind === "table")
          return (
            <div
              key={index}
              className="overflow-x-auto"
              tabIndex={0}
              role="region"
              aria-label="Article table"
            >
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    {block.rows[0]?.map((cell, i) => (
                      <th
                        key={i}
                        scope="col"
                        className="border border-ink bg-brand-yellow p-2 text-left"
                      >
                        {cell}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.slice(1).map((row, i) => (
                    <tr key={i}>
                      {row.map((cell, j) => (
                        <td className="break-words border border-ink p-2" key={j}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        if (block.kind === "video") {
          const url =
            block.provider === "vimeo"
              ? `https://player.vimeo.com/video/${block.videoId}`
              : `https://www.youtube-nocookie.com/embed/${block.videoId}`;
          return (
            <details key={index}>
              <summary className="cursor-pointer py-2 font-bold">
                Play video · {block.caption}
              </summary>
              {block.videoId && (
                <iframe
                  className="aspect-video w-full"
                  title={block.caption}
                  src={url}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              )}
            </details>
          );
        }
        if (block.kind === "flip")
          return (
            <details
              key={index}
              className="space-y-3 bg-brand-yellow p-4 brutal-border brutal-shadow-sm"
            >
              <summary className="cursor-pointer font-display">
                {block.front}
                <span className="block text-sm font-sans font-bold">Reveal the other side</span>
              </summary>
              {block.frontImage && <Figure photo={{ url: block.frontImage, alt: block.front }} />}
              {block.backImage && <Figure photo={{ url: block.backImage, alt: block.back }} />}
              <p className="wrap-anywhere">{block.back}</p>
            </details>
          );
        if (block.kind === "comparison") return <Comparison key={index} block={block} />;
        if (block.kind === "convo")
          return (
            <div key={index} className="space-y-3">
              {block.fictional && (
                <p className="font-bold">Fictional or reconstructed conversation</p>
              )}
              {block.messages.map((message, i) => (
                <div
                  key={i}
                  className={`max-w-[88%] space-y-1 border-2 border-ink p-3 ${(message.side ? message.side === "right" : i % 2 !== 0) ? "ml-auto bg-brand-yellow" : "bg-brand-cyan"}`}
                >
                  <p className="flex items-center gap-2 font-bold">
                    {message.avatar && (
                      <img
                        alt=""
                        src={resolveProductImage(message.avatar)}
                        width={28}
                        height={28}
                        className="size-7 rounded-full"
                      />
                    )}
                    {message.speaker}
                    {message.timestamp && (
                      <time dateTime={message.timestamp} className="ml-auto shrink-0 text-xs">
                        {message.timestamp}
                      </time>
                    )}
                  </p>
                  <p className="wrap-anywhere whitespace-pre-wrap">{message.text}</p>
                  {message.photo && <Figure photo={message.photo} />}
                </div>
              ))}
            </div>
          );
        const product = products.data?.find(({ slug }) => slug === block.slug);
        if (!product && !preview) return null;
        return (
          <ArticleProductCard key={index} slug={block.slug} text={block.text} product={product} />
        );
      })}
    </article>
  );
}

function ArticleProductCard({
  slug,
  text,
  product,
}: {
  slug: string;
  text?: string;
  product?: Awaited<ReturnType<typeof getArticleProducts>>[number] | undefined;
}) {
  return (
    <aside
      className="grid min-w-0 gap-4 border-2 border-ink bg-paper p-3 text-ink sm:grid-cols-[9rem_1fr]"
      aria-label="Shoppable product"
    >
      {product?.primary_image_url && (
        <img
          src={resolveProductImage(product.primary_image_url)}
          alt=""
          loading="lazy"
          width={144}
          height={144}
          className="aspect-square w-36 max-w-full object-cover"
        />
      )}
      <div className="min-w-0 space-y-2">
        <Link to="/deals/$slug" params={{ slug: slug }} className="inline-flex font-bold underline">
          {product?.title || text || "Select a catalog product"}
        </Link>
        {product && (
          <p className="font-bold">
            {product.price_display}
            {product.merchant_name && ` · ${product.merchant_name}`}
          </p>
        )}
        {product && text && text !== product.title && <p className="wrap-anywhere">{text}</p>}
        {product?.hasAffiliateLink && (
          <>
            <p className="text-sm">We may earn a commission through this link.</p>
            <a
              className="inline-flex min-h-11 items-center border-2 border-ink bg-brand-yellow px-4 font-bold"
              href={getOutboundAffiliateHref(product.slug, "article")}
              rel="sponsored noopener noreferrer"
              target="_blank"
            >
              BUY HERE
            </a>
          </>
        )}
      </div>
    </aside>
  );
}
