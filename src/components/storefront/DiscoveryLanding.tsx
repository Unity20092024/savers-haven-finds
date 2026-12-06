import {
  ArrowRight,
  ArrowUpLeft,
  Gift,
  Heart,
  House,
  MoveDownRight,
  MoveUpRight,
  Zap,
} from "lucide-react";
import {
  defaultDiscoveryCollections,
  editorialPromotionKeys,
  getEditorialPromotion,
  type HomepageDesign,
} from "@/lib/editorial";
import { resolveProductImage } from "@/lib/product-images";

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
  homeHref,
  collections,
  promotions,
}: {
  collections: HomepageDesign["discoveryCollections"];
  promotions: HomepageDesign["editorialPromotions"];
  homeHref?: string | undefined;
}) {
  const tiles = editorialPromotionKeys.map((id) => ({
    id,
    ...getEditorialPromotion(id, promotions?.[id]),
  }));
  const quick = tiles
    .slice(0, 4)
    .filter(({ visible }) => visible)
    .sort((a, b) => a.order - b.order);
  const gifts = tiles
    .slice(4)
    .filter(({ visible }) => visible)
    .sort((a, b) => a.order - b.order);
  const imageSrc = (image: string, art: string) =>
    image ? resolveProductImage(image) : artwork + "/" + art + ".webp";
  return (
    <div className="landing-discovery" id="discover-finds">
      {quick.length > 0 && (
        <div className="landing-quick-grid">
          {quick.map(({ id, title, color, art, image, subtitle, action, href }) => (
            <a
              key={id}
              href={href}
              className="landing-promo"
              data-color={color}
              data-promotion={id}
            >
              <img src={imageSrc(image, art)} alt="" loading="lazy" width="450" height="450" />
              <h2>{title}</h2>
              {subtitle && <p>{subtitle}</p>}
              <span className="landing-action">
                {action} <ArrowRight aria-hidden />
              </span>
            </a>
          ))}
        </div>
      )}
      {gifts.length > 0 && (
        <section aria-label="Gift discovery" className="landing-gift-grid">
          {gifts.map(({ id, title, color, art, image, subtitle, action, href }) =>
            id === "gift-intro" ? (
              <div key={id} className="landing-gift-title" data-color={color}>
                {image && (
                  <img
                    className="landing-gift-intro-art"
                    src={resolveProductImage(image)}
                    alt=""
                    loading="lazy"
                  />
                )}
                <h2>{title}</h2>
                {subtitle && <p>{subtitle}</p>}
                <a className="landing-action" href={href}>
                  {action} <ArrowRight aria-hidden />
                </a>
                <Smile className="landing-gift-smile" />
                <span className="landing-gift-spark" aria-hidden="true">
                  Discover
                  <br />
                  something
                  <br />
                  good
                </span>
              </div>
            ) : (
              <a
                className="landing-gift-panel"
                key={id}
                href={href}
                data-color={color}
                data-promotion={id}
                aria-label={title}
              >
                <img src={imageSrc(image, art)} alt="" loading="lazy" width="450" height="450" />
                {subtitle && (
                  <span className="landing-note">
                    {subtitle} <MoveDownRight aria-hidden />
                  </span>
                )}
                <strong>
                  <span>{title}</span> <MoveUpRight aria-hidden />
                </strong>
              </a>
            ),
          )}
        </section>
      )}
      <DiscoveryCollections config={collections} homeHref={homeHref} />
    </div>
  );
}
