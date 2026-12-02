import { ArrowUpRight, Images } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VoteStrip } from "@/components/storefront/VoteStrip";
import { type CardStyle, type ProductItem } from "@/lib/deals-logic";
import { getProductGallery, resolveProductImage } from "@/lib/product-images";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: ProductItem;
  cardStyle: CardStyle;
  userVote: "up" | "down" | null;
  isVoting: boolean;
  onVote: (productId: string, voteType: "up" | "down") => void;
  onOpenDetail: (product: ProductItem) => void;
}

const STYLE_CONFIG: Record<
  CardStyle,
  {
    shell: string;
    topBar: string;
    badge: string;
    priceBox: string;
    buyVariant: "brutalYellow" | "brutalCyan" | "brutalBlack" | "brutalLime";
    titleBlock: string;
  }
> = {
  "acid-block": {
    shell: "bg-paper brutal-border brutal-shadow brutal-card-hover",
    topBar: "bg-brand-yellow text-ink border-b-[3px] border-ink",
    badge: "bg-ink text-brand-yellow",
    priceBox: "bg-brand-lime text-ink brutal-border",
    buyVariant: "brutalYellow",
    titleBlock: "text-ink",
  },
  "zine-cutout": {
    shell: "bg-paper brutal-border-thick brutal-shadow-lg brutal-card-hover",
    topBar: "bg-ink text-paper border-b-[3px] border-ink",
    badge: "bg-brand-pink text-ink -rotate-2 brutal-border",
    priceBox: "bg-brand-pink text-ink brutal-border",
    buyVariant: "brutalCyan",
    titleBlock: "bg-ink text-brand-yellow px-2.5 py-1.5 -mx-1",
  },
  "cyber-grid": {
    shell: "bg-brand-cyan/30 brutal-border brutal-shadow brutal-card-hover",
    topBar: "bg-brand-cyan text-ink border-b-[3px] border-ink",
    badge: "bg-brand-lime text-ink brutal-border",
    priceBox: "bg-ink text-brand-lime brutal-border",
    buyVariant: "brutalBlack",
    titleBlock: "text-ink",
  },
  "signal-poster": {
    shell: "bg-paper brutal-border-thick brutal-shadow brutal-card-hover",
    topBar: "bg-brand-orange text-ink border-b-[3px] border-ink",
    badge: "bg-paper text-ink brutal-border",
    priceBox: "bg-brand-yellow text-ink brutal-border",
    buyVariant: "brutalLime",
    titleBlock: "text-ink underline decoration-[3px] decoration-brand-orange underline-offset-4",
  },
};

export function ProductCard({
  product,
  cardStyle,
  userVote,
  isVoting,
  onVote,
  onOpenDetail,
}: ProductCardProps) {
  const cfg = STYLE_CONFIG[cardStyle];
  const imageSrc = resolveProductImage(product.primary_image_url);
  const galleryCount = getProductGallery(product.primary_image_url, product.gallery_images).length;

  return (
    <article
      onClick={() => onOpenDetail(product)}
      className={cn(
        "group min-w-0 flex flex-col justify-between cursor-pointer text-left focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-brand-pink",
        cfg.shell,
      )}
    >
      <div>
        {/* Style-distinct top strip */}
        <div className={cn("flex items-center justify-between gap-2 px-3 py-2", cfg.topBar)}>
          <span className="truncate font-mono text-[11px] font-bold uppercase tracking-wider">
            {product.merchant_name}
          </span>
          {product.badge_text ? (
            <span
              className={cn(
                "max-w-[60%] truncate px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
                cfg.badge,
              )}
            >
              {product.badge_text}
            </span>
          ) : null}
        </div>

        {/* Product photo frame */}
        <div
          className={cn(
            "relative aspect-square overflow-hidden border-b-[3px] border-ink bg-muted",
            cardStyle === "zine-cutout" && "p-2.5 bg-brand-pink/20 brutal-stripe",
          )}
        >
          <button
            type="button"
            aria-label={`View details for ${product.title}`}
            onClick={(event) => {
              event.stopPropagation();
              onOpenDetail(product);
            }}
            className="absolute inset-0 z-10 cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-[-4px] focus-visible:outline-brand-pink"
          />
          <img
            src={imageSrc}
            alt={product.title}
            loading="lazy"
            width={816}
            height={816}
            className={cn(
              "h-full w-full object-cover transition-transform duration-200 group-hover:scale-105",
              cardStyle === "zine-cutout" && "brutal-border",
            )}
          />
          <div
            className={cn(
              "absolute bottom-2.5 left-1.5 flex max-w-[calc(100%-0.75rem)] flex-wrap items-baseline gap-1 px-1.5 py-1 font-mono font-bold",
              cfg.priceBox,
            )}
          >
            <span className="text-lg leading-none">{product.price_display}</span>
            {product.original_price_display ? (
              <span className="text-xs line-through opacity-75">
                {product.original_price_display}
              </span>
            ) : null}
          </div>
          {galleryCount > 1 ? (
            <div className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 bg-paper px-2 py-0.5 font-mono text-[10px] font-bold text-ink brutal-border">
              <Images className="h-3 w-3" />
              {galleryCount}
            </div>
          ) : null}
        </div>

        {/* Copy block */}
        <div className="p-3.5 pb-2">
          <h3 className={cn("font-display text-base leading-tight uppercase", cfg.titleBlock)}>
            {product.title}
          </h3>
          <p className="mt-2 line-clamp-3 text-sm font-medium leading-snug text-foreground/85">
            {product.short_description}
          </p>
        </div>
      </div>

      {/* Rating + BUY HERE bottom actions */}
      <div className="space-y-2.5 p-3.5 pt-2">
        <VoteStrip
          compact
          thumbsUp={product.thumbs_up}
          thumbsDown={product.thumbs_down}
          userVote={userVote}
          isPending={isVoting}
          onVote={(voteType) => onVote(product.id, voteType)}
        />

        <Button asChild variant={cfg.buyVariant} size="lg" className="w-full text-sm">
          <a
            href={"/go/" + encodeURIComponent(product.slug)}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={(e) => e.stopPropagation()}
          >
            BUY HERE
            <ArrowUpRight className="h-4 w-4 stroke-[3]" />
          </a>
        </Button>
      </div>
    </article>
  );
}
