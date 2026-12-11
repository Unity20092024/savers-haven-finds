import { resolveProductImage } from "@/lib/product-images";
import { isAnnouncementDestination } from "@/lib/marquee";
import { Eye } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ImageSticker } from "@/components/storefront/ImageSticker";
import type { HomeArticleSection as Section } from "@/lib/homepage-editorial";
import type { Article } from "@/lib/articles";

type Card = Pick<
  Article,
  | "id"
  | "slug"
  | "title"
  | "topic"
  | "image_url"
  | "image_alt"
  | "published_at"
  | "author_name"
  | "view_count"
  | "appearance"
>;

export function HomeArticleSection({ section, articles }: { section: Section; articles: Card[] }) {
  if (!articles.length) return null;
  const list = section.layout === "horizontal" || section.layout === "ranked";
  return (
    <section
      className="magazine-articles space-y-5 px-4 py-6 sm:px-7 sm:py-8"
      data-editorial-section={section.id}
      aria-label={section.heading}
      style={{ backgroundColor: section.background, color: section.foreground }}
    >
      <div className="relative isolate flex flex-wrap items-end justify-between gap-3 border-b border-current/20 pb-3">
        <span className="magazine-title-echo -z-10" aria-hidden="true">
          {section.heading}
        </span>
        <h2
          className="wrap-anywhere font-display text-[clamp(2.2rem,6vw,5.2rem)] leading-[.92] tracking-[-.055em] uppercase"
          style={{ color: section.headingColor }}
        >
          {section.heading}
        </h2>
        {section.seeAll && isAnnouncementDestination(section.seeAll.trim()) && (
          <a className="py-2 text-sm font-bold underline" href={section.seeAll}>
            View all articles
          </a>
        )}
      </div>
      <ol className={`grid min-w-0 gap-4 ${list ? "" : "grid-cols-2 sm:gap-6"}`}>
        {articles.map((article, index) => {
          const lead = index === 0 && (section.layout === "mixed" || section.layout === "overlay");
          const horizontal = list || (section.layout === "mixed" && !lead);
          const overlay = lead && !!article.image_url;
          return (
            <li
              key={article.id}
              className={`min-w-0 ${lead || (horizontal && section.layout === "mixed") ? "col-span-full" : ""}`}
            >
              <Link
                to="/articles/$slug"
                params={{ slug: article.slug }}
                className={`group relative flex min-w-0 gap-3 overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 ${horizontal ? "items-center border-b border-current/15 pb-3" : "flex-col"}`}
              >
                {section.layout === "ranked" && (
                  <span
                    className="w-8 shrink-0 text-center font-display text-3xl tabular-nums"
                    style={{ color: section.headingColor }}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                )}
                {article.image_url && (
                  <div
                    className={`relative shrink-0 overflow-hidden rounded-md ${horizontal ? "w-[26%] max-w-44" : "w-full"}`}
                  >
                    <img
                      loading="lazy"
                      src={resolveProductImage(article.image_url)}
                      alt={article.image_alt}
                      className={`w-full object-cover ${overlay ? "aspect-[4/3] sm:aspect-[2.5]" : "aspect-[4/3]"}`}
                    />
                    {section.stickers && article.appearance.sticker && (
                      <ImageSticker
                        kind={article.appearance.sticker}
                        side={article.appearance.stickerSide ?? "right"}
                        size={article.appearance.stickerSize}
                      />
                    )}
                  </div>
                )}
                <div
                  className={`min-w-0 space-y-1.5 ${overlay ? "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-4 pt-12 text-white sm:p-7 sm:pt-20" : ""}`}
                >
                  {section.badges && article.topic && (
                    <span className="inline-block -rotate-3 border-2 border-ink bg-brand-yellow px-2 py-1 font-display text-[0.65rem] text-ink uppercase">
                      {article.topic}
                    </span>
                  )}
                  <h3
                    className={`wrap-anywhere font-display leading-tight group-hover:underline ${lead ? "text-2xl sm:text-4xl" : section.layout === "compact" ? "text-sm sm:text-base" : "text-base sm:text-xl"}`}
                  >
                    {article.title}
                  </h3>
                  {article.published_at && section.layout !== "compact" && (
                    <time className="text-xs opacity-90" dateTime={article.published_at}>
                      {new Intl.DateTimeFormat("en-US", {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      }).format(new Date(article.published_at))}
                    </time>
                  )}
                  {lead && <p className="text-sm font-medium">{article.author_name}</p>}
                  <p className="flex items-center gap-1.5 text-xs">
                    <Eye
                      size={15}
                      fill="currentColor"
                      strokeWidth={1.7}
                      className="magazine-eye"
                      aria-hidden
                    />
                    {article.view_count} {article.view_count === 1 ? "view" : "views"}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
