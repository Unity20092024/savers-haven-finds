import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Flame,
  Gift,
  Heart,
  ShoppingBag,
  Smile,
  TrendingUp,
  Zap,
} from "lucide-react";
import { resolveProductImage } from "@/lib/product-images";
import { cn } from "@/lib/utils";
import { isAnnouncementDestination } from "@/lib/marquee";
import type { SectionDesign } from "@/lib/editorial";

const icons = {
  fire: Flame,
  trending: TrendingUp,
  lightning: Zap,
  "shopping-bag": ShoppingBag,
  heart: Heart,
  smile: Smile,
  gift: Gift,
};
const verifiedLabels = new Set(["price-drop", "community-favorite", "discount", "best-seller"]);

function Decoration({ design }: { design: SectionDesign }) {
  if (
    design.artUrl &&
    (isAnnouncementDestination(design.artUrl) ||
      design.artUrl.startsWith("storage:products/editorial/"))
  )
    return (
      <img
        alt=""
        src={resolveProductImage(design.artUrl)}
        width={design.artSize}
        height={design.artSize}
        className="max-h-28 max-w-[25%] object-contain"
      />
    );
  const Icon = icons[design.art as keyof typeof icons];
  if (Icon)
    return (
      <Icon
        aria-hidden
        size={design.artSize}
        strokeWidth={2.5}
        className={cn("max-h-28 max-w-[25%] shrink-0", design.art === "fire" && "editorial-fire")}
      />
    );
  if (!design.art || verifiedLabels.has(design.art)) return null;
  return (
    <span
      aria-hidden
      className="max-w-[30%] -rotate-6 bg-ink p-1.5 text-center font-mono text-xs font-bold uppercase text-paper sm:p-2"
      style={{ fontSize: Math.min(16, Math.round(design.artSize / 5)) }}
    >
      {design.art.replaceAll("-", " ")}
    </span>
  );
}

export function EditorialHeading({ design }: { design: SectionDesign }) {
  return (
    <div
      className={cn(
        "relative isolate grid min-h-28 content-end gap-3 overflow-hidden p-3 brutal-border-thick brutal-shadow sm:min-h-36 sm:p-5",
        `editorial-color-${design.accent}`,
      )}
      style={{ textAlign: design.alignment }}
    >
      {design.word && (
        <span
          aria-hidden
          data-word={design.word}
          className="editorial-word pointer-events-none absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2 overflow-hidden whitespace-nowrap px-2 font-display text-[clamp(2.5rem,12vw,11rem)] uppercase leading-none"
          style={{
            opacity: design.opacity / 100,
            color:
              design.wordColor === "ink" || design.wordColor === "paper"
                ? `var(--${design.wordColor})`
                : `var(--brand-${design.wordColor})`,
          }}
        />
      )}
      <div
        className={cn(
          "flex items-center gap-3",
          design.artPosition === "left" && "flex-row-reverse",
          !design.art && !design.artUrl && "block",
        )}
      >
        <h2 className="min-w-0 grow wrap-anywhere font-display text-3xl uppercase leading-none sm:text-5xl xl:text-6xl">
          {design.title}
        </h2>
        <Decoration design={design} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        {design.subtitle && <p className="text-sm font-bold sm:text-base">{design.subtitle}</p>}
        {design.seeAll && isAnnouncementDestination(design.seeAll) && (
          <a
            href={design.seeAll}
            className="ml-auto inline-flex items-center gap-1 bg-paper px-2 py-1 font-mono text-xs font-bold uppercase brutal-border"
          >
            See all <ArrowUpRight size={14} aria-hidden />
          </a>
        )}
      </div>
    </div>
  );
}

export function EditorialLayout({
  design,
  children,
}: {
  design: SectionDesign;
  children: ReactNode[];
}) {
  const [slide, setSlide] = useState(0);
  const grid = {
    featured:
      children.length === 1 ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 gap-4 sm:grid-cols-2",
    mosaic: "editorial-mosaic grid grid-cols-2 gap-3 lg:grid-cols-4",
    compact: "grid grid-cols-2 gap-3 lg:grid-cols-4",
    horizontal: "grid gap-3 sm:grid-cols-2",
    mixed: "editorial-mixed grid grid-cols-2 gap-3 lg:grid-cols-4",
    scroll:
      "grid grid-flow-col auto-cols-[65%] gap-3 overflow-x-auto overscroll-x-contain p-1 sm:auto-cols-[33%] lg:auto-cols-[22%]",
    categories: "grid grid-cols-2 gap-3 lg:grid-cols-4",
    slider: "grid",
    ranked: "grid gap-3 sm:grid-cols-2",
  }[design.layout];
  if (children.length === 0) return null;
  const position = slide % children.length;
  return (
    <div
      className={cn(
        "min-w-0 space-y-4",
        design.background !== "paper" &&
          design.background !== "ink" &&
          `editorial-color-${design.background} p-2 sm:p-3`,
        design.background === "ink" && "bg-ink p-2 sm:p-3",
      )}
    >
      <div
        className={grid}
        tabIndex={design.layout === "scroll" ? 0 : undefined}
        aria-label={design.layout === "scroll" ? `${design.title} collection` : undefined}
      >
        {design.layout === "slider" ? children[position] : children}
      </div>
      {design.layout === "slider" && children.length > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="Previous feature"
            className="bg-paper p-2 brutal-border"
            onClick={() => setSlide((position - 1 + children.length) % children.length)}
          >
            <ArrowLeft aria-hidden />
          </button>
          <span className="bg-paper px-3 py-1 font-mono text-sm" aria-live="polite">
            {position + 1} of {children.length}
          </span>
          <button
            type="button"
            aria-label="Next feature"
            className="bg-paper p-2 brutal-border"
            onClick={() => setSlide((position + 1) % children.length)}
          >
            <ArrowRight aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
