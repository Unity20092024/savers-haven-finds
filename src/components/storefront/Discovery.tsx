import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Images } from "lucide-react";
import { getStorefrontCatalog } from "@/lib/deals.functions";
import {
  filterAndSortProducts,
  selectCuratedProducts,
  type DealFilterOptions,
  type ProductItem,
} from "@/lib/deals-logic";
import { resolveProductImage } from "@/lib/product-images";
import { StorefrontFooter, StorefrontHeader } from "./StorefrontHeader";
import { type HomepageDesign, type SectionDesign } from "@/lib/editorial";
import { cn } from "@/lib/utils";
import type { CSSProperties, ReactNode } from "react";
import type { DiscoverySearch } from "@/lib/discovery-route";

type Catalog = Awaited<ReturnType<typeof getStorefrontCatalog>>;
type Collection = "featured" | "trending" | "todays_deals";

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
        <div className="relative isolate overflow-hidden border-b-2 border-brand-yellow py-3 sm:py-5">
          {word && (
            <span
              aria-hidden
              data-word={word}
              className="editorial-word pointer-events-none absolute right-1 top-1/2 -z-10 -translate-y-1/2 font-display text-[clamp(3rem,11vw,10rem)] uppercase leading-none text-ink/15"
            />
          )}
          <h1
            className={cn(
              "text-3xl leading-tight sm:text-5xl",
              productTitle ? "font-sans font-bold tracking-tight" : "font-display uppercase",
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
}: {
  product: ProductItem;
  design?: SectionDesign;
  rank?: number | undefined;
  headingLevel?: 2 | 3;
  lead?: boolean;
  onOpenDetail?: (product: ProductItem) => void;
}) {
  const horizontal = design?.layout === "horizontal" || design?.layout === "ranked";
  const spotlight = design?.layout === "featured";
  const shape = design?.shape ?? "rectangle";
  const ratio = shape === "square" ? "1" : (design?.ratio ?? "5:4").replace(":", "/");
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <article
      data-product={product.slug}
      data-border={design?.border ?? "fine"}
      className={cn(
        "editorial-card group relative flex min-w-0 flex-col bg-paper text-ink",
        design && `editorial-accent-${design.accent}`,
        horizontal && "editorial-card-row",
        spotlight && "editorial-card-spotlight",
        lead && "editorial-card-lead",
      )}
    >
      <Link
        to="/deals/$slug"
        params={{ slug: product.slug }}
        className={cn(
          "flex h-full flex-col focus-visible:outline-3 focus-visible:outline-offset-2",
          (horizontal || spotlight) && "flex-row items-center",
        )}
      >
        <div
          className={cn("editorial-image min-w-0", `editorial-shape-${shape}`)}
          style={{ "--editorial-image-ratio": ratio } as CSSProperties}
        >
          <img
            src={resolveProductImage(product.primary_image_url)}
            alt=""
            loading={lead ? "eager" : "lazy"}
            width={816}
            height={816}
            className="block w-full object-cover"
            style={{ aspectRatio: ratio }}
          />
        </div>
        <div
          className={cn(
            "flex min-w-0 grow flex-col items-start gap-1.5 px-2.5 py-2 sm:gap-2 sm:px-4 sm:py-3",
            onOpenDetail && "pr-12 sm:pr-13",
          )}
        >
          {rank !== undefined && (
            <span className="text-xs font-mono font-bold">{String(rank).padStart(2, "0")}</span>
          )}
          <Heading
            className={cn(
              "font-sans text-sm font-bold leading-tight tracking-tight group-hover:underline sm:text-lg",
              (lead || spotlight) && "text-lg sm:text-3xl lg:text-4xl",
            )}
          >
            {product.title}
          </Heading>
          {(lead || spotlight || horizontal) && (
            <p
              className={cn(
                "text-xs leading-snug text-ink/75 sm:text-sm",
                horizontal ? "line-clamp-1" : "line-clamp-2",
              )}
            >
              {product.short_description}
            </p>
          )}
          <span className="editorial-price font-mono text-sm font-bold">
            {product.price_display}
          </span>
          {!!product.comment_count && (
            <span className="text-xs font-bold">
              {product.comment_count} {product.comment_count === 1 ? "comment" : "comments"}
            </span>
          )}
        </div>
      </Link>
      {onOpenDetail && (
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          aria-label={`View details for ${product.title}`}
          className="absolute bottom-1 right-1 grid size-10 place-items-center rounded-full text-ink hover:bg-brand-cyan focus-visible:outline-2 focus-visible:outline-offset-[-3px]"
        >
          <Images size={17} aria-hidden />
        </button>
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
  const curated = collection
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
          <DiscoveryCard key={product.id} product={product} />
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
