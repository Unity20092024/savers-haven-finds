import { EditorialProductPhoto } from "./EditorialProductPhoto";
import { PageAdvertising } from "./AdPlacement";
import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Eye, Images, MessageCircle, Share2 } from "lucide-react";
import { getStorefrontCatalog } from "@/lib/deals.functions";
import {
  filterAndSortProducts,
  selectCuratedProducts,
  getOutboundAffiliateHref,
  type DealFilterOptions,
  type ProductItem,
} from "@/lib/deals-logic";
import { resolveProductImage } from "@/lib/product-images";
import { StorefrontFooter, StorefrontHeader } from "./StorefrontHeader";
import {
  defaultBuyLabel,
  productBuyLabel,
  sectionPaint,
  rankProducts,
  type CardRefinement,
  type HomepageDesign,
  type SectionDesign,
} from "@/lib/editorial";
import { cn } from "@/lib/utils";
import type { CSSProperties, ReactNode } from "react";
import type { DiscoverySearch } from "@/lib/discovery-route";

type Catalog = Awaited<ReturnType<typeof getStorefrontCatalog>>;
import { FavoriteButton } from "@/components/community/FavoriteButton";
import { ProductCommentDialog } from "@/components/community/ProductCommentDialog";
import { ProductImageDecorations } from "./ProductImageDecorations";
import type { CardAppearance } from "@/lib/card-appearance";
import { toast } from "sonner";

export type { CardRefinement } from "@/lib/editorial";

type Collection = "featured" | "trending" | "hot" | "todays_deals";

export function StorefrontPage({
  title,
  word,
  children,
  productTitle = false,
}: {
  title: string;
  word?: string;
  children: ReactNode;
  productTitle?: boolean;
}) {
  return (
    <div className="min-h-screen bg-background">
      <StorefrontHeader />
      <main className="mx-auto max-w-[1440px] space-y-8 px-4 py-7 sm:px-6 sm:py-10">
        <div className="storefront-page-heading relative isolate overflow-hidden border-b-4 border-brand-yellow p-4 sm:p-6">
          {word && (
            <span
              aria-hidden
              data-word={word}
              className="editorial-word pointer-events-none absolute right-1 top-1/2 -z-10 -translate-y-1/2 font-display text-[clamp(3rem,11vw,10rem)] uppercase leading-none text-white/15"
            />
          )}
          <h1
            className={cn(
              "wrap-anywhere font-display text-[clamp(1.8rem,6vw,4.8rem)] leading-[.95] tracking-[-.06em]",
              !productTitle && "uppercase",
            )}
          >
            {title}
          </h1>
        </div>
        {children}
      </main>
      <StorefrontFooter />
    </div>
  );
}

export function DiscoveryCard({
  product,
  design,
  rank,
  headingLevel = design ? 3 : 2,
  lead = false,
  onOpenDetail,
  voting,
  topic,
  pinned = false,
  appearance,
  buyLabel = defaultBuyLabel,
  refinement,
  imageSizes,
}: {
  product: ProductItem;
  design?: SectionDesign;
  rank?: number | undefined;
  headingLevel?: 2 | 3;
  lead?: boolean;
  onOpenDetail?: (product: ProductItem) => void;
  voting?: ReactNode;
  topic?: string | undefined;
  pinned?: boolean;
  appearance?: CardAppearance | undefined;
  buyLabel?: string;
  refinement?: CardRefinement;
  imageSizes?: string;
}) {
  const commentButton = useRef<HTMLButtonElement>(null);
  const [discussion, setDiscussion] = useState(false);
  const [actualCount, setActualCount] = useState<number>();
  const [failedPreviewImage, setFailedPreviewImage] = useState<string>();
  const image = resolveProductImage(product.primary_image_url);
  const commentCount = actualCount ?? product.comment_count;
  const horizontal =
    refinement === "spotlight" ||
    (!refinement && (design?.layout === "horizontal" || design?.layout === "ranked"));
  const detailOnly = refinement && refinement !== "signature";
  const spotlight = !refinement && design?.layout === "featured";
  const fullCard = refinement === "signature" || lead || spotlight || design?.cardSize === "large";
  const shape = refinement ? "rectangle" : (design?.shape ?? "rectangle");
  const ratio =
    shape === "square" || shape === "circle" ? "1" : (design?.ratio ?? "5:4").replace(":", "/");
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const checkout = (
    <div className={refinement ? "refinement-checkout" : "ml-auto"}>
      <p className="text-xs">Paid link</p>
      {refinement ? (
        <div className="refinement-buy-group">
          <a
            className="refinement-buy"
            href={getOutboundAffiliateHref(product.slug, "editorial-card")}
            target="_blank"
            rel="noopener noreferrer sponsored"
          >
            {buyLabel}
          </a>
          <a
            className="refinement-buy refinement-buy-arrow"
            href={getOutboundAffiliateHref(product.slug, "editorial-card")}
            aria-label={`Open retailer offer for ${product.title}`}
            target="_blank"
            rel="noopener noreferrer sponsored"
          >
            <ArrowUpRight size={20} aria-hidden />
          </a>
        </div>
      ) : (
        <a
          href={getOutboundAffiliateHref(product.slug, "editorial-card")}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="ml-auto inline-flex min-h-11 items-center gap-1 rounded bg-brand-yellow px-2 text-xs font-bold text-ink uppercase"
        >
          {buyLabel}
          <ArrowUpRight size={14} aria-hidden />
        </a>
      )}
    </div>
  );
  const media = (
    <div className="editorial-media photo-sticker-anchor min-w-0">
      <div
        className={cn("editorial-image min-w-0", `editorial-shape-${shape}`)}
        style={{ "--editorial-image-ratio": ratio } as CSSProperties}
      >
        {refinement && (!image || image === failedPreviewImage) ? (
          <div className="refinement-image-placeholder" style={{ aspectRatio: ratio }}>
            Image unavailable
          </div>
        ) : imageSizes ? (
          <EditorialProductPhoto
            reference={product.primary_image_url}
            sizes={imageSizes}
            onError={() => setFailedPreviewImage(image)}
            alt=""
            loading={lead ? "eager" : "lazy"}
            width={816}
            height={816}
            className="block w-full object-cover"
            style={{ aspectRatio: ratio }}
          />
        ) : (
          <img
            src={image}
            onError={refinement ? () => setFailedPreviewImage(image) : undefined}
            alt=""
            loading={lead ? "eager" : "lazy"}
            width={816}
            height={816}
            className="block w-full object-cover"
            style={{ aspectRatio: ratio }}
          />
        )}
      </div>
      <ProductImageDecorations
        appearance={refinement ? { ...appearance, badgeVisible: false } : appearance}
        section={design}
        topic={topic}
      />
    </div>
  );
  const information = (
    <div
      className={cn(
        "flex min-w-0 grow flex-col items-start gap-1.5 px-2.5 py-2 sm:gap-2 sm:px-4 sm:py-3",
        refinement && "refinement-info",
      )}
    >
      {pinned && (
        <span className="rounded bg-brand-yellow px-1.5 py-0.5 text-ink text-[.65rem] font-bold uppercase">
          Editor selected
        </span>
      )}
      {rank !== undefined && (
        <span className="text-xs font-mono font-bold">{String(rank).padStart(2, "0")}</span>
      )}
      {refinement &&
        (appearance?.badgeVisible ?? design?.topicBadges ?? true) &&
        (appearance?.badgeText || topic) && (
          <span className="refinement-category">{appearance?.badgeText || topic}</span>
        )}
      <Heading
        className={cn(
          "font-display text-[0.98rem] leading-[1.12] wrap-anywhere group-hover:underline sm:text-lg",
          (lead || spotlight) && "font-display text-xl tracking-tight sm:text-3xl lg:text-4xl",
        )}
      >
        {product.title}
      </Heading>
      {(lead || spotlight || horizontal || refinement === "signature" || refinement === "mini") &&
        (!refinement || product.short_description) && (
          <p
            className={cn(
              "text-xs leading-snug sm:text-sm",
              horizontal ? "line-clamp-1" : "line-clamp-2",
            )}
          >
            {product.short_description}
          </p>
        )}
      <span
        className={cn(
          "editorial-price font-display text-base sm:text-lg",
          fullCard && "text-xl sm:text-2xl",
        )}
      >
        {product.price_display}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs">
        {(!detailOnly || refinement === "spotlight") && product.merchant_name && (
          <span className="wrap-anywhere">{product.merchant_name}</span>
        )}
        {(fullCard || shape === "circle") && (
          <span className="inline-flex items-center gap-1">
            <Eye size={14} aria-hidden /> {product.view_count}
            <span className="sr-only">views</span>
          </span>
        )}
      </span>
    </div>
  );
  const palette = design ? sectionPaint(design) : undefined;
  return (
    <article
      data-product={product.slug}
      data-card-refinement={refinement}
      data-border={refinement ? "none" : (design?.border ?? "fine")}
      data-card-size={design?.cardSize ?? "auto"}
      style={
        !refinement && palette && design
          ? ({
              ...(shape === "circle" && design.background === "red" && !design.paint?.card
                ? {}
                : {
                    backgroundColor: palette.card,
                    color: palette.cardText,
                  }),
              borderColor: palette.border,
              borderWidth: design.paint?.borderWidth,
              ...(design.paint?.shadowDepth !== undefined
                ? {
                    boxShadow: `${design.paint.shadowDepth}px ${design.paint.shadowDepth}px 0 ${palette.shadow}`,
                  }
                : { "--section-shadow": palette.shadow }),
            } as CSSProperties)
          : undefined
      }
      className={cn(
        "editorial-card group relative flex min-w-0 flex-col bg-paper text-ink",
        refinement && "refinement-card",
        shape === "circle" && "editorial-card-circle",
        !fullCard && "editorial-card-compact-sticker",
        design && `editorial-accent-${design.accent}`,
        horizontal && "editorial-card-row",
        spotlight && "editorial-card-spotlight",
        lead && "editorial-card-lead",
      )}
    >
      {refinement === "spotlight" ? (
        <>
          <Link
            className="refinement-horizontal-image"
            to="/deals/$slug"
            params={{ slug: product.slug }}
            aria-label={`View ${product.title}`}
          >
            {media}
          </Link>
          <Link
            className="refinement-horizontal-copy"
            to="/deals/$slug"
            params={{ slug: product.slug }}
          >
            {information}
          </Link>
          {checkout}
        </>
      ) : (
        <Link
          to="/deals/$slug"
          params={{ slug: product.slug }}
          className={cn(
            "flex grow flex-col focus-visible:outline-3 focus-visible:outline-offset-2",
            refinement && "refinement-detail",
            (horizontal || spotlight) && "flex-row items-center",
          )}
        >
          {media}
          {information}
        </Link>
      )}

      {voting && <div className="px-2.5 pt-1 sm:px-4">{voting}</div>}
      {!detailOnly && (
        <div
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-1 px-2 pb-2 pt-1 sm:px-3",
            refinement && "refinement-actions",
          )}
        >
          <button
            type="button"
            ref={commentButton}
            onClick={() => setDiscussion(true)}
            aria-label={`Comments for ${product.title}${commentCount !== undefined ? `, ${commentCount}` : ""}`}
            className="inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-xs font-bold hover:bg-brand-cyan"
          >
            <MessageCircle size={16} aria-hidden />
            {commentCount !== undefined && <span>{commentCount}</span>}
          </button>
          {onOpenDetail && (
            <button
              type="button"
              onClick={() => onOpenDetail(product)}
              aria-label={`View details for ${product.title}`}
              className="grid size-9 place-items-center rounded-full hover:bg-brand-cyan"
            >
              <Images size={17} aria-hidden />
            </button>
          )}
          {fullCard && <FavoriteButton product={product} />}
          {fullCard && (
            <button
              type="button"
              aria-label={`Share ${product.title}`}
              className="grid size-9 place-items-center rounded-full hover:bg-brand-cyan"
              onClick={async () => {
                const url = new URL(`/deals/${product.slug}`, window.location.origin).href;
                try {
                  if (navigator.share) await navigator.share({ title: product.title, url });
                  else {
                    await navigator.clipboard.writeText(url);
                    toast.success("Product link copied.");
                  }
                } catch (error) {
                  if (!(error instanceof DOMException && error.name === "AbortError"))
                    toast.error("Could not share the link.");
                }
              }}
            >
              <Share2 size={16} aria-hidden />
            </button>
          )}
          {(fullCard || shape === "circle") && checkout}
        </div>
      )}
      {discussion && (
        <ProductCommentDialog
          product={product}
          onClose={() => {
            setDiscussion(false);
            requestAnimationFrame(() => commentButton.current?.focus());
          }}
          onCountChange={setActualCount}
        />
      )}
    </article>
  );
}

export function CategoryCards({
  catalog,
  design,
  limit,
  headingLevel = 2,
  section,
  preferUnused = [],
}: {
  catalog: Pick<Catalog, "categories" | "products">;
  design?: HomepageDesign;
  limit?: number;
  headingLevel?: 2 | 3;
  section?: SectionDesign;
  preferUnused?: ProductItem[];
}) {
  const colors = [
    "bg-brand-cyan",
    "bg-brand-pink",
    "bg-brand-yellow",
    "bg-brand-lime",
    "bg-brand-orange",
  ];
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <div
      className="editorial-layout grid grid-cols-2 sm:grid-cols-[repeat(2,minmax(0,1fr))]"
      data-spacing={section?.spacing ?? "standard"}
    >
      {catalog.categories.slice(0, limit ?? catalog.categories.length).map((category, index) => {
        const custom = design?.categories[category.id];
        const photo = [...preferUnused, ...catalog.products].find(
          (product) => product.category_id === category.id,
        );
        const image = custom?.image
          ? resolveProductImage(custom.image)
          : photo
            ? resolveProductImage(photo.primary_image_url)
            : "";
        return (
          <Link
            key={category.id}
            to="/categories/$slug"
            params={{ slug: category.slug }}
            data-border={section?.border ?? "none"}
            className={`editorial-card group overflow-hidden rounded-sm ${custom ? `editorial-color-${custom.color}` : colors[index % colors.length]}`}
          >
            {image && (
              <img
                src={image}
                alt=""
                width={816}
                height={816}
                loading="lazy"
                className={cn(
                  "aspect-[2/1] w-full object-cover sm:aspect-[3/1]",
                  `editorial-shape-${section?.shape ?? "rectangle"}`,
                )}
              />
            )}
            <div className="flex items-center justify-between gap-2 p-2 sm:p-4">
              <Heading className="font-sans text-sm font-bold sm:text-xl">{category.name}</Heading>
              <ArrowUpRight size={17} className="shrink-0" aria-hidden />
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function Discovery({
  catalog,
  search,
  path,
  title,
  word,
  collection,
  category,
}: {
  catalog: Catalog;
  search: DiscoverySearch;
  path: string;
  title: string;
  word: string;
  collection?: Collection;
  category?: string;
}) {
  const filters: DealFilterOptions = {
    query: search.q ?? "",
    categorySlug: category ?? search.category ?? "",
    retailerSlug: search.retailer ?? "",
    minPrice: search.min ?? null,
    maxPrice: search.max ?? null,
    sort: search.sort ?? "featured",
  };
  const curated =
    collection === "trending" || collection === "hot"
      ? rankProducts(catalog.products, collection, catalog.design?.ranking)
      : collection
        ? selectCuratedProducts(collection, catalog.products)
        : catalog.products;
  const products = filterAndSortProducts(curated, catalog.categories, catalog.retailers, filters);
  const results =
    collection && !search.sort
      ? curated.filter((product) => products.some(({ id }) => id === product.id))
      : products;
  const input = "min-w-0 w-full bg-paper p-2 text-sm brutal-border";
  return (
    <StorefrontPage title={title} word={word}>
      <PageAdvertising location={path.startsWith("/categories/") ? "category" : "discovery"} />
      <form
        action={path}
        role="search"
        aria-label="Filter finds"
        className="grid grid-cols-2 items-end gap-3 bg-paper p-3 brutal-border sm:grid-cols-3 lg:grid-cols-7"
      >
        <label className="col-span-2 lg:col-span-1">
          Search
          <input name="q" type="search" maxLength={160} defaultValue={search.q} className={input} />
        </label>
        {!category && (
          <label>
            Category
            <select name="category" defaultValue={search.category ?? ""} className={input}>
              <option value="">All categories</option>
              {catalog.categories.map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Retailer
          <select name="retailer" defaultValue={search.retailer ?? ""} className={input}>
            <option value="">All retailers</option>
            {catalog.retailers.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Minimum price
          <input
            name="min"
            type="number"
            min="0"
            step="0.01"
            defaultValue={search.min}
            className={input}
          />
        </label>
        <label>
          Maximum price
          <input
            name="max"
            type="number"
            min="0"
            step="0.01"
            defaultValue={search.max}
            className={input}
          />
        </label>
        <label>
          Sort
          <select name="sort" defaultValue={search.sort ?? ""} className={input}>
            <option value="">Default</option>
            <option value="newest">Newest</option>
            <option value="popular">Most upvotes</option>
            <option value="price-asc">Price low to high</option>
            <option value="price-desc">Price high to low</option>
          </select>
        </label>
        <button className="bg-brand-yellow p-2 font-display uppercase brutal-border" type="submit">
          Apply filters
        </button>
      </form>
      <p className="font-mono text-sm font-bold">
        {results.length} {results.length === 1 ? "find" : "finds"}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {results.map((product) => (
          <DiscoveryCard
            key={product.id}
            product={product}
            buyLabel={
              catalog.design ? productBuyLabel(catalog.design, product.id) : defaultBuyLabel
            }
            appearance={{
              ...catalog.design.categoryAppearance?.[product.category_id],
              ...catalog.design.productAppearance?.[product.id],
            }}
            topic={catalog.categories.find(({ id }) => id === product.category_id)?.name}
          />
        ))}
      </div>
      {results.length === 0 && (
        <p className="bg-paper p-4 brutal-border">
          No finds match these filters.{" "}
          <a href={path} className="font-bold underline">
            Clear filters
          </a>
        </p>
      )}
    </StorefrontPage>
  );
}
