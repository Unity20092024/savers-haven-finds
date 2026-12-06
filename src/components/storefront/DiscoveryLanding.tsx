import {
  ArrowRight,
  ArrowUpLeft,
  Flame,
  Gift,
  Heart,
  House,
  MoveDownRight,
  MoveUpRight,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { DiscoveryCard } from "./Discovery";
import {
  defaultDiscoveryCollections,
  hotHomepageSection,
  productBuyLabel,
  sectionDefaults,
  type HomepageDesign,
} from "@/lib/editorial";
import { resolveProductImage } from "@/lib/product-images";
import type { ProductItem } from "@/lib/deals-logic";

const artwork = "/images/redesign";

function Crown() {
  return (
    <svg viewBox="0 0 90 65" className="landing-crown" aria-hidden="true">
      <path d="m10 28 13 25 46-1 12-30-22 17-12-27-14 27-23-11m9 27 49-1" />
    </svg>
  );
}

function Smile({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M53 11c-8-9-34-9-44 7C-3 37 9 58 30 60c20 2 33-17 29-35-2-8-7-13-12-15M20 22l-1 9m20-10-1 10M16 40c4 14 25 17 32 0" />
    </svg>
  );
}

export function DiscoveryHero() {
  return (
    <section id="top" aria-labelledby="landing-heading" className="landing-hero landing-grain">
      <div className="landing-hero-copy">
        <h1 id="landing-heading" className="landing-headline">
          <span>Find your</span>
          <span>
            Next <Crown />
          </span>
          <span>Obsession.</span>
        </h1>
        <p>Discover strange, useful, and downright delightful finds for every kind of human.</p>
        <div className="landing-hero-action">
          <a href="#discover-finds" className="landing-action">
            Start discovering <ArrowRight aria-hidden />
          </a>
          <span aria-hidden="true" className="landing-note landing-hero-note">
            <ArrowUpLeft aria-hidden /> Good stuff
            <br />
            lives here.
          </span>
        </div>
      </div>
      <figure className="landing-collage">
        <picture>
          <source media="(max-width: 600px)" srcSet={artwork + "/hero-compact.webp"} />
          <img
            src={artwork + "/hero.webp"}
            alt="Collage of an orange mushroom lamp, cat mug, colorful headphones, and alien socks"
            width="960"
            height="720"
            fetchPriority="high"
          />
        </picture>
        <span className="landing-note landing-normal" aria-hidden="true">
          Normal is boring. <MoveDownRight aria-hidden />
        </span>
        <span className="landing-sticker landing-weird" aria-hidden="true">
          Weird gifts
          <br />
          better days. <Smile />
        </span>
        <span className="landing-sticker landing-real" aria-hidden="true">
          Gifts for
          <br />
          real people
        </span>
        <Smile className="landing-smile" />
        <span className="landing-note landing-different" aria-hidden="true">
          Shop different. <MoveUpRight aria-hidden />
        </span>
      </figure>
    </section>
  );
}

const discovery = [
  {
    title: "For the unpicky.",
    color: "pink",
    art: "duck",
    description: "Cool gifts for every kind of weirdo.",
    action: "Explore",
    href: "/categories",
  },
  {
    title: "Under $25.",
    color: "cyan",
    art: "cat",
    description: "Big personality. Small price tag.",
    action: "Shop now",
    href: "/search?max=25&sort=price-asc",
  },
  {
    title: "Just dropped.",
    color: "lime",
    art: "crate",
    description: "New finds. Same great taste.",
    action: "See what’s new",
    href: "/search?sort=newest",
  },
];

const giftPanels = [
  {
    image: "wavy-lamp",
    color: "cyan",
    label: "Bright ideas live here",
    tag: "Light it up",
    href: "/search?q=light",
  },
  {
    image: "waffle",
    color: "orange",
    label: "Small appliances, big joy",
    tag: "Kitchen finds",
    href: "/categories",
  },
  {
    image: "tote",
    color: "pink",
    label: "Carry more good things",
    tag: "Discover gifts",
    href: "/featured",
  },
];

const collectionIcons = {
  "for-them": Gift,
  "under-25": Zap,
  "home-finds": House,
  "just-because": Heart,
};

export function DiscoveryCollections({
  config,
  homeHref,
}: {
  config: HomepageDesign["discoveryCollections"];
  homeHref?: string | undefined;
}) {
  return (
    <nav className="landing-category-grid" aria-label="Gift collections">
      {Object.entries(defaultDiscoveryCollections).map(([key, base]) => {
        const id = key as keyof typeof defaultDiscoveryCollections;
        const Icon = collectionIcons[id];
        const { title, subtitle, color, href, image } = {
          ...base,
          href: id === "home-finds" ? (homeHref ?? base.href) : base.href,
          ...config?.[id],
        };
        return (
          <a key={id} href={href} data-color={color}>
            {image ? (
              <img
                className="landing-category-icon aspect-square object-cover"
                src={resolveProductImage(image)}
                alt=""
                width="62"
                height="62"
                loading="lazy"
              />
            ) : (
              <Icon className="landing-category-icon" aria-hidden />
            )}
            <span>
              <strong>{title}</strong>
              <small>{subtitle}</small>
            </span>
            <ArrowRight className="landing-category-arrow" aria-hidden />
          </a>
        );
      })}
    </nav>
  );
}

export function DiscoveryIntro({
  featured,
  onOpenDetail,
  homeHref,
  collections,
  design,
  voting,
}: {
  featured?: ProductItem | undefined;
  collections: HomepageDesign["discoveryCollections"];
  design: HomepageDesign;
  voting?: ReactNode;
  onOpenDetail: (item: ProductItem) => void;
  homeHref?: string | undefined;
}) {
  return (
    <div className="landing-discovery" id="discover-finds">
      <div className="landing-quick-grid">
        {discovery.map(({ title, color, art, description, action, href }) => (
          <a key={title} href={href} className="landing-promo" data-color={color}>
            <img
              src={artwork + "/" + art + ".webp"}
              alt=""
              loading="lazy"
              width="450"
              height="450"
            />
            <h2>{title}</h2>
            <p>{description}</p>
            <span className="landing-action">
              {action} <ArrowRight aria-hidden />
            </span>
          </a>
        ))}
        {featured && (
          <div className="landing-quick-product">
            <a
              className="landing-feature-tag"
              href={featured.is_trending ? "/trending" : "/featured"}
            >
              <Flame size={15} aria-hidden /> {featured.is_trending ? "Trending" : "Featured"}
            </a>
            <DiscoveryCard
              product={featured}
              appearance={{
                ...design.categoryAppearance?.[featured.category_id],
                ...design.productAppearance?.[featured.id],
              }}
              voting={voting}
              buyLabel={productBuyLabel(design, featured.id)}
              lead
              design={{
                ...sectionDefaults(hotHomepageSection),
                layout: "horizontal",
                shape: "rectangle",
                ratio: "1:1",
                cornerSticker: "",
              }}
              onOpenDetail={onOpenDetail}
            />
          </div>
        )}
      </div>

      <section aria-labelledby="gift-discovery-title" className="landing-gift-grid">
        <div className="landing-gift-title">
          <h2 id="gift-discovery-title">Gifts worth talking about.</h2>
          <p>Unique finds. Real people. Brighter days.</p>
          <Link className="landing-action" to="/featured">
            Explore the finds <ArrowRight aria-hidden />
          </Link>
          <Smile className="landing-gift-smile" />
          <span className="landing-gift-spark" aria-hidden="true">
            Discover
            <br />
            something
            <br />
            good
          </span>
        </div>
        {giftPanels.map(({ image, color, label, tag, href }) => (
          <a className="landing-gift-panel" key={image} href={href} data-color={color}>
            <img
              src={artwork + "/" + image + ".webp"}
              alt=""
              loading="lazy"
              width="450"
              height="450"
            />
            <span className="landing-note">
              {label} <MoveDownRight aria-hidden />
            </span>
            <strong>
              {tag} <MoveUpRight size={15} aria-hidden />
            </strong>
          </a>
        ))}
      </section>

      <DiscoveryCollections config={collections} homeHref={homeHref} />
    </div>
  );
}
