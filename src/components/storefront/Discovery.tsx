import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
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
import type { ReactNode } from "react";
import type { DiscoverySearch } from "@/lib/discovery-route";

type Catalog = Awaited<ReturnType<typeof getStorefrontCatalog>>;
type Collection = "featured" | "trending" | "todays_deals";

export function StorefrontPage({
  title,
  word,
  children,
}: {
  title: string;
  word?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <StorefrontHeader />
      <main className="mx-auto max-w-[1440px] space-y-8 px-4 py-7 sm:px-6 sm:py-10">
        <div className="relative isolate overflow-hidden bg-brand-yellow p-5 brutal-border-thick brutal-shadow sm:p-8">
          {word && (
            <span
              aria-hidden
              data-word={word}
              className="editorial-word pointer-events-none absolute right-1 top-1/2 -z-10 -translate-y-1/2 font-display text-[clamp(3rem,11vw,10rem)] uppercase leading-none text-ink/15"
            />
          )}
          <h1 className="font-display text-3xl uppercase leading-none sm:text-5xl">{title}</h1>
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
}: {
  product: ProductItem;
  design?: SectionDesign;
  rank?: number | undefined;
  headingLevel?: 2 | 3;
}) {
  const horizontal =
    design?.layout === "horizontal" ||
    design?.layout === "ranked" ||
    design?.layout === "compact" ||
    design?.layout === "featured";
  const shape = design?.shape ?? "rectangle";
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden bg-paper brutal-border brutal-shadow-sm">
      <Link
        to="/deals/$slug"
        params={{ slug: product.slug }}
        className={cn(
          "flex grow flex-col focus-visible:outline-3 focus-visible:outline-offset-[-5px]",
          horizontal && "sm:flex-row sm:items-center",
        )}
      >
        <div
          className={cn(
            "w-full",
            horizontal && "sm:w-2/5 sm:shrink-0 sm:p-2",
            shape !== "rectangle" && "p-1.5",
          )}
        >
          <img
            src={resolveProductImage(product.primary_image_url)}
            alt=""
            loading="lazy"
            width={816}
            height={816}
            className={cn("w-full object-cover", `editorial-shape-${shape}`)}
            style={{
              aspectRatio: shape === "square" ? "1" : (design?.ratio ?? "5:4").replace(":", "/"),
            }}
          />
        </div>
        <div className="flex min-w-0 grow flex-col items-start gap-2 p-2.5 sm:p-4">
          <span className="font-mono text-[10px] font-bold uppercase">
            {rank !== undefined && (
              <span className="mr-1 inline-block bg-brand-yellow px-1">#{rank}</span>
            )}
            {product.merchant_name}
          </span>
          <Heading
            className={cn(
              "font-display text-xs uppercase leading-tight group-hover:underline sm:text-lg",
              design?.layout === "featured" && "text-xl sm:text-4xl",
            )}
          >
            {product.title}
          </Heading>
          <span className="mt-auto bg-brand-lime px-2 py-0.5 font-mono text-sm font-bold brutal-border">
            {product.price_display}
          </span>
        </div>
      </Link>
    </article>
  );
}

export function CategoryCards({
  catalog,
  design,
  limit,
  headingLevel = 2,
}: {
  catalog: Catalog;
  design?: HomepageDesign;
  limit?: number;
  headingLevel?: 2 | 3;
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
    <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {catalog.categories.slice(0, limit ?? catalog.categories.length).map((category, index) => {
        const custom = design?.categories[category.id];
        const photo = catalog.products.find((product) => product.category_id === category.id);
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
            className={`group overflow-hidden brutal-border brutal-shadow-sm ${custom ? `editorial-color-${custom.color}` : colors[index % colors.length]}`}
          >
            {image && (
              <img
                src={image}
                alt=""
                width={816}
                height={816}
                className="aspect-[16/9] w-full border-b-[3px] border-ink object-cover"
              />
            )}
            <div className="flex items-center justify-between gap-2 p-2 sm:p-4">
              <Heading className="font-display text-sm uppercase sm:text-lg">
                {category.name}
              </Heading>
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
