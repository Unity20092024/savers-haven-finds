import { OpenMatchupPreview } from "@/components/community/OpenMatchupPreview";
import "@/routes/_authenticated/design-playground.css";
import { optimizeCatalogImage } from "@/lib/community-photo-image";
import { EditorialPlacementFields } from "./EditorialPlacementFields";
import { SocialMetadataFields } from "./SocialMetadataFields";
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ProductAppearanceFields } from "./ProductAppearanceFields";
import { cardStickers } from "@/lib/card-appearance";
import { Button } from "@/components/ui/button";
import { CategoryCards, DiscoveryCard } from "@/components/storefront/Discovery";
import { DiscoveryCollections } from "@/components/storefront/DiscoveryLanding";
import { EditorialHeading, EditorialLayout } from "@/components/storefront/Editorial";
import { resolveProductImage } from "@/lib/product-images";
import { supabase } from "@/integrations/supabase/client";
import { previewRankingFn, saveHomepageDesignFn } from "@/lib/deals.functions";
import { type CategoryItem, type HomepageSectionItem, type ProductItem } from "@/lib/deals-logic";
import {
  accentColors,
  defaultDiscoveryCollections,
  editorialPromotionKeys,
  getEditorialPromotion,
  type EditorialPromotion,
  type EditorialPromotionKey,
  artOptions,
  borderIntensities,
  headingStyles,
  sectionSpacings,
  designProducts,
  discoveryCollectionKeys,
  editorialLayouts,
  homepageDesignSchema,
  homepageDesignKeys,
  hotHomepageSection,
  productBuyLabel,
  defaultBuyLabel,
  sectionColors,
  sectionPaint,
  sectionPalette,
  cardRefinements,
  editorialSurfaces,
  type HomepageDesignKey,
  imageRatios,
  imageShapes,
  sectionDefaults,
  type HomepageDesign,
  type SectionDesign,
} from "@/lib/editorial";
import { defaultRanking } from "@/lib/engagement";
import { marqueeColors } from "@/lib/marquee";

const paintPresets = [
  ["Pink and lime", "pink", "lime"],
  ["Stone and cyan", "ink", "cyan"],
  ["Yellow and paper", "yellow", "paper"],
] as const;

const field = "mt-1 block w-full min-w-0 bg-paper p-2 text-sm brutal-border";
const imageTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export function HomepageDesignPanel({
  initial,
  sections: storedSections,
  products,
  categories,
}: {
  initial: HomepageDesign;
  sections: HomepageSectionItem[];
  products: ProductItem[];
  categories: CategoryItem[];
}) {
  const [value, setValue] = useState(initial);
  const [promotionKey, setPromotionKey] = useState<EditorialPromotionKey>("unpicky");
  const promotion = getEditorialPromotion(promotionKey, value.editorialPromotions?.[promotionKey]);
  function updatePromotion(patch: Partial<EditorialPromotion>) {
    setValue((previous) => ({
      ...previous,
      editorialPromotions: {
        ...previous.editorialPromotions,
        [promotionKey]: {
          ...getEditorialPromotion(promotionKey, previous.editorialPromotions?.[promotionKey]),
          ...patch,
        },
      },
    }));
  }
  const community = value.communityPhotos ?? { visible: true, order: 40, limit: 4, color: "cyan" };
  const setCommunity = (patch: Partial<typeof community>) =>
    setValue((old) => ({ ...old, communityPhotos: { ...community, ...patch } }));
  const sections = [...storedSections, hotHomepageSection];
  const ranking = value.ranking ?? defaultRanking;
  const [rankingProduct, setRankingProduct] = useState("");
  const [appearanceCategory, setAppearanceCategory] = useState("");
  const [appearanceProduct, setAppearanceProduct] = useState("");
  const [ctaProduct, setCtaProduct] = useState("");
  const [previewRows, setPreviewRows] = useState<Awaited<
    ReturnType<typeof previewRankingFn>
  > | null>(null);
  const calculateRanking = useServerFn(previewRankingFn);
  const [key, setKey] = useState<HomepageDesignKey | undefined>(
    sections.find((item) => item.section_key === "featured")?.section_key ??
      sections[0]?.section_key,
  );
  const [busy, setBusy] = useState(false);
  const [previewImages, setPreviewImages] = useState<Record<string, string>>({});
  const [selection, setSelection] = useState("");
  const client = useQueryClient();
  const save = useServerFn(saveHomepageDesignFn);
  const section = sections.find((item) => item.section_key === key);
  const design = section ? (value.sections[section.section_key] ?? sectionDefaults(section)) : null;
  const preview = design
    ? { ...design, artUrl: previewImages[design.artUrl] ?? design.artUrl }
    : null;
  const matches = design
    ? designProducts(
        design,
        previewRows && ranking.days === previewRows.days
          ? products.map((product) => {
              const item = previewRows.rows.find(({ product_id }) => product_id === product.id);
              const { recent_engagement: _previous, ...base } = product;
              return item ? { ...base, recent_engagement: item } : base;
            })
          : products,
        ranking,
      )
    : [];
  const openPhotos = preview?.presentation === "open-photos";
  const openComparison = preview?.presentation === "open-comparison";
  const previewRefinement = openPhotos ? "open-photo" : preview?.cardRefinement;
  const darkPreview = Boolean(previewRefinement || openComparison || preview?.editorialSurface);
  const previewUsesSamples = darkPreview && matches.length < (openComparison ? 2 : 1);
  const previewProducts = previewUsesSamples
    ? products.filter((product) => product.is_published).slice(0, 3)
    : matches;
  const comparisonChoice = (product: ProductItem, side: "left" | "right") => ({
    label: product.title,
    image: product.primary_image_url,
    appearance: {
      sticker: preview?.cornerSticker,
      stickerSide: side,
      stickerSize: preview?.cornerSize,
      ...value.categoryAppearance?.[product.category_id],
      ...value.productAppearance?.[product.id],
    },
  });
  const previewCards = preview
    ? previewProducts.map((product, index) => (
        <DiscoveryCard
          key={product.id}
          product={product}
          {...(previewRefinement ? { refinement: previewRefinement } : {})}
          design={preview}
          lead={!openPhotos && preview.layout === "mosaic" && index === 0}
          rank={!openPhotos && preview.layout === "ranked" ? index + 1 : undefined}
          pinned={!openPhotos && preview.featured.includes(product.id)}
          appearance={{
            ...value.categoryAppearance?.[product.category_id],
            ...value.productAppearance?.[product.id],
          }}
          topic={categories.find(({ id }) => id === product.category_id)?.name}
          buyLabel={productBuyLabel(value, product.id)}
        />
      ))
    : [];

  function patch<K extends keyof SectionDesign>(name: K, next: SectionDesign[K]) {
    if (!key || !design) return;
    setValue((previous) => ({
      ...previous,
      sections: {
        ...previous.sections,
        [key]: { ...(previous.sections[key] ?? design), [name]: next },
      },
    }));
  }

  function updateCategory(id: string, next: Partial<HomepageDesign["categories"][string]>) {
    setValue((previous) => ({
      ...previous,
      categories: {
        ...previous.categories,
        [id]: { ...{ image: "", color: "cyan" as const }, ...previous.categories[id], ...next },
      },
    }));
  }

  async function upload(file: File, onSuccess: (reference: string) => void) {
    const extension = imageTypes[file.type];
    if (!extension || file.size > 5 * 1024 * 1024) {
      toast.error("Choose a JPEG, PNG, WebP, GIF or AVIF up to 5 MB.");
      return;
    }
    setBusy(true);
    const path = `products/editorial/${crypto.randomUUID()}.${extension}`;
    try {
      const bucket = supabase.storage.from("product-images");
      const { error } = await bucket.upload(path, await optimizeCatalogImage(file), {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw new Error(error.message);
      const ref = `storage:${path}`;
      const { data } = await bucket.createSignedUrl(path, 3600);
      if (data) setPreviewImages((old) => ({ ...old, [ref]: data.signedUrl }));
      onSuccess(ref);
      toast.success("Image uploaded. Save to publish it.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = homepageDesignSchema.safeParse(value);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the settings and try again.");
      return;
    }
    setBusy(true);
    try {
      setValue(await save({ data: parsed.data }));
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin-dashboard"] }),
        client.invalidateQueries({ queryKey: ["public-site-settings"] }),
        client.invalidateQueries({ queryKey: ["storefront-catalog"] }),
      ]);
      toast.success("Homepage design saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save design.");
    } finally {
      setBusy(false);
    }
  }

  function choose<K extends keyof SectionDesign>(
    name: K,
    label: string,
    options: readonly SectionDesign[K][],
  ) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          className={field}
          value={String(design?.[name] ?? "")}
          onChange={(e) =>
            patch(
              name,
              options.find((option) => String(option) === e.target.value)!,
            )
          }
        >
          {options.map((option) => (
            <option value={String(option)} key={String(option)}>
              {String(option) || "None"}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <form className="min-w-0 space-y-5 bg-paper p-4 brutal-border sm:p-6" onSubmit={submit}>
      <h2 className="font-display text-2xl uppercase">Homepage Design</h2>
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <label className="block max-w-md">
          Homepage section
          <select
            className={field}
            value={key}
            onChange={(e) => {
              setKey(sections.find((item) => item.section_key === e.target.value)?.section_key);
              setSelection("");
            }}
          >
            {sections.map((item) => (
              <option value={item.section_key} key={item.id}>
                {value.sections[item.section_key]?.title ?? item.title}
              </option>
            ))}
          </select>
        </label>
        {design && preview && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <label>
                Title
                <input
                  className={field}
                  value={design.title}
                  maxLength={80}
                  required
                  onChange={(e) => patch("title", e.target.value)}
                />
              </label>
              <label>
                Subtitle
                <input
                  className={field}
                  value={design.subtitle}
                  maxLength={160}
                  onChange={(e) => patch("subtitle", e.target.value)}
                />
              </label>
              <label>
                Background word
                <input
                  className={field}
                  value={design.word}
                  maxLength={24}
                  onChange={(e) => patch("word", e.target.value)}
                />
              </label>
              <label>
                Background word opacity
                <input
                  className={field}
                  type="number"
                  min={0}
                  max={45}
                  value={design.opacity}
                  onChange={(e) => patch("opacity", Number(e.target.value))}
                />
              </label>
              {choose("wordColor", "Background word color", marqueeColors)}
              {choose("foreground", "Foreground heading color", ["auto", "ink", "paper"])}
              {choose("alignment", "Alignment", ["left", "center", "right"])}
              {choose("accent", "Accent color", accentColors)}
              {choose("background", "Section background", sectionColors)}
              <fieldset className="col-span-2 min-w-0 space-y-3 border border-ink/30 p-3">
                <legend className="px-1 font-bold">Section color and depth</legend>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="Section palette presets"
                >
                  {paintPresets.map(([label, surface, card]) => {
                    const selected = sectionPaint(design);
                    return (
                      <Button
                        type="button"
                        variant="outline"
                        key={label}
                        aria-pressed={
                          selected.background === sectionPalette[surface] &&
                          selected.card === sectionPalette[card]
                        }
                        onClick={() =>
                          patch("paint", {
                            ...design.paint,
                            section: sectionPalette[surface],
                            card: sectionPalette[card],
                          })
                        }
                      >
                        <span
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 border border-ink"
                          style={{ background: sectionPalette[surface] }}
                        />
                        <span
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 border border-ink"
                          style={{ background: sectionPalette[card] }}
                        />
                        {label}
                      </Button>
                    );
                  })}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ["section", "Section surface", "background"],
                      ["card", "Card surface", "card"],
                      ["heading", "Heading text", "heading"],
                      ["text", "Body text", "sectionText"],
                      ["link", "See All links", "link"],
                      ["word", "Background word", "word"],
                      ["border", "Border color", "border"],
                      ["shadow", "Shadow color", "shadow"],
                    ] as const
                  ).map(([name, label, fallback]) => (
                    <label key={name}>
                      {label}
                      <input
                        type="color"
                        className={field}
                        value={design.paint?.[name] ?? sectionPaint(design)[fallback]}
                        onChange={(event) =>
                          patch("paint", { ...design.paint, [name]: event.target.value })
                        }
                      />
                    </label>
                  ))}
                  {(
                    [
                      ["borderWidth", "Border thickness", 0, 8],
                      ["shadowDepth", "Shadow depth", 0, 12],
                      ["wordSize", "Background word maximum size", 35, 180],
                    ] as const
                  ).map(([name, label, min, max]) => (
                    <label key={name}>
                      {label}
                      <input
                        type="number"
                        className={field}
                        min={min}
                        max={max}
                        placeholder="Layout default"
                        value={design.paint?.[name] ?? ""}
                        onChange={(event) =>
                          patch("paint", {
                            ...design.paint,
                            [name]: event.target.value ? Number(event.target.value) : undefined,
                          })
                        }
                      />
                    </label>
                  ))}
                  <label>
                    Brand card color
                    <select
                      className={field}
                      value={
                        Object.entries(sectionPalette).find(
                          ([, color]) => color === design.paint?.card,
                        )?.[0] ?? ""
                      }
                      onChange={(event) => {
                        const name = event.target.value as keyof typeof sectionPalette;
                        if (name) patch("paint", { ...design.paint, card: sectionPalette[name] });
                      }}
                    >
                      <option value="">Custom or automatic</option>
                      {Object.keys(sectionPalette).map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <p className="text-sm">
                  Text falls back to a readable color when a selection has insufficient contrast.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (!key || !section) return;
                    const defaults = sectionDefaults(section);
                    setValue((old) => ({
                      ...old,
                      sections: {
                        ...old.sections,
                        [key]: {
                          ...design,
                          paint: defaults.paint,
                          background: defaults.background,
                          foreground: defaults.foreground,
                          wordColor: defaults.wordColor,
                        },
                      },
                    }));
                  }}
                >
                  Reset section colors
                </Button>
              </fieldset>
              {choose("headingStyle", "Heading style", headingStyles)}
              {choose("border", "Border intensity", borderIntensities)}
              {choose("spacing", "Layout spacing", sectionSpacings)}
              {choose("layout", "Card layout", editorialLayouts)}
              <label className="col-span-2">
                Editorial presentation
                <select
                  className={field}
                  value={design.presentation ?? "enclosed"}
                  onChange={(event) => {
                    const next = event.target.value;
                    patch(
                      "presentation",
                      next === "open-photos" || next === "open-comparison" ? next : "enclosed",
                    );
                  }}
                >
                  <option value="enclosed">Enclosed cards</option>
                  <option value="open-photos">Open editorial photo collection</option>
                  <option value="open-comparison">Open VS/OR comparison</option>
                </select>
              </label>
              {choose("shape", "Thumbnail shape", imageShapes)}
              {choose("ratio", "Image aspect ratio", imageRatios)}
              {choose("cardSize", "Card size", ["auto", "small", "medium", "large"])}
              <label>
                Product card style
                <select
                  className={field}
                  value={design.cardRefinement ?? ""}
                  onChange={(event) =>
                    patch(
                      "cardRefinement",
                      cardRefinements.find((variant) => variant === event.target.value),
                    )
                  }
                >
                  <option value="">Current section style</option>
                  <option value="signature">Featured dark</option>
                  <option value="medium">Medium dark</option>
                  <option value="compact">Compact dark</option>
                  <option value="spotlight">Horizontal dark</option>
                  <option value="tilted">Tilted dark editorial</option>
                  <option value="photo">Editorial photo</option>
                  <option value="mini">Tilted discovery (legacy selection)</option>
                </select>
                <span className="block text-sm">
                  Card style is previewed here before homepage integration.
                </span>
              </label>
              <label>
                Dark section surface
                <select
                  className={field}
                  value={design.editorialSurface ?? ""}
                  onChange={(event) => {
                    const surface = event.target.value;
                    patch(
                      "editorialSurface",
                      surface === "foundation" ||
                        surface === "charcoal" ||
                        surface === "plum" ||
                        surface === "midnight"
                        ? surface
                        : undefined,
                    );
                  }}
                >
                  <option value="">Use section default</option>
                  <option value="foundation">Dark foundation</option>
                  <option value="charcoal">Dark charcoal</option>
                  <option value="plum">Deep plum</option>
                  <option value="midnight">Midnight purple</option>
                </select>
              </label>
              <label>
                Desktop columns
                <select
                  className={field}
                  value={design.columns ?? ""}
                  onChange={(event) =>
                    patch("columns", event.target.value ? Number(event.target.value) : undefined)
                  }
                >
                  <option value="">Use layout default</option>
                  {[2, 3, 4, 5, 6].map((count) => (
                    <option key={count}>{count}</option>
                  ))}
                </select>
              </label>
              {choose("source", "Content source", [...homepageDesignKeys, "all"])}
              {choose("ordering", "Content order", ["automatic", "manual"])}
              <label>
                Item limit
                <input
                  className={field}
                  type="number"
                  min={1}
                  max={24}
                  value={design.limit}
                  onChange={(e) => patch("limit", Number(e.target.value))}
                />
              </label>
              <label>
                Section order
                <input
                  className={field}
                  type="number"
                  min={0}
                  max={100}
                  value={design.order}
                  onChange={(e) => patch("order", Number(e.target.value))}
                />
              </label>
              <label>
                See All destination
                <input
                  className={field}
                  value={design.seeAll}
                  onChange={(e) => patch("seeAll", e.target.value)}
                />
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={design.visible}
                  onChange={(e) => patch("visible", e.target.checked)}
                />
                Show section
              </label>
            </div>
            {(design.ordering === "manual" ||
              design.source === "trending" ||
              design.source === "hot") && (
              <div className="space-y-2">
                <label className="block">
                  {design.ordering === "automatic"
                    ? "Pin a product above ranked finds"
                    : "Featured products"}
                  <select
                    className={field}
                    value={selection}
                    onChange={(e) => setSelection(e.target.value)}
                  >
                    <option value="">Select a published product</option>
                    {products
                      .filter(
                        (product) => product.is_published && !design.featured.includes(product.id),
                      )
                      .map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.title}
                        </option>
                      ))}
                  </select>
                </label>
                <Button
                  type="button"
                  variant="brutalCyan"
                  disabled={!selection}
                  onClick={() => {
                    patch("featured", [...design.featured, selection]);
                    setSelection("");
                  }}
                >
                  Add to section
                </Button>
                <ol className="space-y-2">
                  {design.featured.map((id, index) => (
                    <li key={id} className="flex flex-wrap items-center gap-2">
                      <span className="mr-auto">
                        {products.find((product) => product.id === id)?.title ??
                          "Unavailable product"}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!index}
                        onClick={() => {
                          const list = [...design.featured];
                          const previous = list[index - 1];
                          if (!previous) return;
                          list[index - 1] = id;
                          list[index] = previous;
                          patch("featured", list);
                        }}
                      >
                        Move up
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          patch(
                            "featured",
                            design.featured.filter((entry) => entry !== id),
                          )
                        }
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {choose("art", "Heading decoration", ["", ...artOptions])}
              {choose("cornerSticker", "Image corner sticker", cardStickers)}
              {choose("topicBadges", "Show category badge", [true, false])}
              <label>
                Image sticker size
                <input
                  className={field}
                  type="number"
                  min={24}
                  max={96}
                  placeholder="Automatic"
                  value={design.cornerSize ?? ""}
                  onChange={(event) =>
                    patch("cornerSize", event.target.value ? Number(event.target.value) : undefined)
                  }
                />
              </label>
              {choose("artPosition", "Sticker position", ["left", "right"])}
              <label>
                Sticker size
                <input
                  className={field}
                  type="number"
                  min={24}
                  max={100}
                  value={design.artSize}
                  onChange={(e) => patch("artSize", Number(e.target.value))}
                />
              </label>
              <label>
                Sticker image URL
                <input
                  className={field}
                  value={design.artUrl}
                  onChange={(e) => patch("artUrl", e.target.value)}
                />
              </label>
              <label className="col-span-2">
                Upload sticker
                <input
                  className={field}
                  type="file"
                  accept={Object.keys(imageTypes).join(",")}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void upload(file, (ref) => patch("artUrl", ref));
                    e.target.value = "";
                  }}
                />
              </label>
              <Button
                className="self-end"
                type="button"
                variant="outline"
                onClick={() => {
                  const current = value.sections[key!] ?? design;
                  setValue({
                    ...value,
                    sections: { ...value.sections, [key!]: { ...current, art: "", artUrl: "" } },
                  });
                }}
              >
                Remove sticker
              </Button>
            </div>
            <div
              className="min-w-0 space-y-3 border-t-4 border-ink p-3"
              style={{
                background: preview.editorialSurface
                  ? editorialSurfaces[preview.editorialSurface]
                  : darkPreview
                    ? editorialSurfaces.foundation
                    : sectionPaint(preview).background,
                color: darkPreview ? "#F5F2F6" : sectionPaint(preview).sectionText,
              }}
            >
              <p className="font-display uppercase">
                Live preview {design.visible ? "" : "(hidden on homepage)"}
              </p>
              <EditorialHeading design={preview} preview />
              {design.layout === "categories" && !openPhotos && !openComparison ? (
                <CategoryCards
                  catalog={{ categories, products }}
                  design={{
                    ...value,
                    categories: Object.fromEntries(
                      Object.entries(value.categories).map(([id, category]) => [
                        id,
                        {
                          ...category,
                          image: previewImages[category.image] ?? category.image,
                        },
                      ]),
                    ),
                  }}
                  section={preview}
                  limit={preview.limit}
                  headingLevel={3}
                />
              ) : (
                <div className={darkPreview ? "design-playground" : undefined}>
                  {previewUsesSamples && previewProducts.length > 0 && (
                    <p className="mb-3 text-sm">
                      Sample products for this style. The section currently has no matching
                      products.
                    </p>
                  )}
                  {previewProducts.length === 0 && (
                    <p>No products are available for this preview.</p>
                  )}
                  {openComparison ? (
                    previewProducts.length >= 2 ? (
                      <OpenMatchupPreview
                        separator="OR"
                        choices={[
                          comparisonChoice(previewProducts[0]!, "left"),
                          comparisonChoice(previewProducts[1]!, "right"),
                        ]}
                      />
                    ) : (
                      <p>Two products are needed for a comparison.</p>
                    )
                  ) : openPhotos ? (
                    <div className="open-photo-grid">{previewCards}</div>
                  ) : (
                    <EditorialLayout design={preview} painted>
                      {previewCards}
                    </EditorialLayout>
                  )}
                </div>
              )}
            </div>
          </>
        )}
        <h3 className="font-display text-lg uppercase">Rankings and retailer buttons</h3>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {(
            [
              ["days", "Ranking days", 1, 90, 1],
              ["minUpvotes", "Minimum upvotes", 2, 1000, 1],
              ["hotRatio", "HOT positive ratio", 0.5, 1, 0.01],
              ["voteWeight", "Vote weight", 1, 20, 0.1],
              ["commentWeight", "Comment weight", 0, 5, 0.1],
              ["saveWeight", "Save weight", 0, 5, 0.1],
              ["viewWeight", "View weight", 0, 1, 0.1],
            ] as const
          ).map(([name, label, min, max, step]) => (
            <label key={name}>
              {label}
              <input
                className={field}
                type="number"
                required
                min={min}
                max={max}
                step={step}
                value={ranking[name]}
                onChange={(event) =>
                  setValue({ ...value, ranking: { ...ranking, [name]: +event.target.value } })
                }
              />
            </label>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            try {
              setPreviewRows(await calculateRanking({ data: { days: ranking.days } }));
            } catch {
              toast.error("Ranking data is unavailable on this database.");
            }
          }}
        >
          Refresh ranking preview
        </Button>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            Exclude from automatic rankings
            <select
              className={field}
              value={rankingProduct}
              onChange={(event) => setRankingProduct(event.target.value)}
            >
              <option value="">Choose a product</option>
              {products
                .filter((product) => product.is_published)
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.title}
                  </option>
                ))}
            </select>
          </label>
          <Button
            type="button"
            className="self-end"
            variant="outline"
            disabled={!rankingProduct}
            onClick={() => {
              const excluded = ranking.excluded.includes(rankingProduct)
                ? ranking.excluded.filter((id) => id !== rankingProduct)
                : [...ranking.excluded, rankingProduct];
              setValue({ ...value, ranking: { ...ranking, excluded } });
            }}
          >
            {ranking.excluded.includes(rankingProduct)
              ? "Include in rankings"
              : "Exclude from rankings"}
          </Button>
          <label>
            Default retailer button
            <input
              className={field}
              maxLength={28}
              value={value.buyLabel ?? defaultBuyLabel}
              onChange={(event) => setValue({ ...value, buyLabel: event.target.value })}
            />
          </label>
          <label>
            Product button override
            <select
              className={field}
              value={ctaProduct}
              onChange={(event) => setCtaProduct(event.target.value)}
            >
              <option value="">Choose a product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.title}
                </option>
              ))}
            </select>
          </label>
          {ctaProduct && (
            <label>
              Override label
              <input
                className={field}
                maxLength={28}
                placeholder="Use the default"
                value={value.productBuyLabels?.[ctaProduct] ?? ""}
                onChange={(event) => {
                  const next = { ...value.productBuyLabels };
                  if (event.target.value) next[ctaProduct] = event.target.value;
                  else delete next[ctaProduct];
                  setValue({ ...value, productBuyLabels: next });
                }}
              />
            </label>
          )}
        </div>
        <fieldset className="space-y-4 border-t border-ink/20 pt-4">
          <legend className="font-display uppercase">Product image appearance</legend>
          <label className="block max-w-md">
            Category defaults
            <select
              className={field}
              value={appearanceCategory}
              onChange={(event) => setAppearanceCategory(event.target.value)}
            >
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          {appearanceCategory && (
            <ProductAppearanceFields
              value={value.categoryAppearance?.[appearanceCategory] ?? {}}
              onChange={(appearance) =>
                setValue((old) => ({
                  ...old,
                  categoryAppearance: {
                    ...old.categoryAppearance,
                    [appearanceCategory]: appearance,
                  },
                }))
              }
            />
          )}
          <label className="block max-w-md">
            Product appearance override
            <select
              className={field}
              value={appearanceProduct}
              onChange={(event) => setAppearanceProduct(event.target.value)}
            >
              <option value="">Choose a product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.title}
                </option>
              ))}
            </select>
          </label>
          {appearanceProduct && (
            <ProductAppearanceFields
              value={value.productAppearance?.[appearanceProduct] ?? {}}
              onChange={(appearance) =>
                setValue((old) => ({
                  ...old,
                  productAppearance: { ...old.productAppearance, [appearanceProduct]: appearance },
                }))
              }
            />
          )}
          {products
            .filter(
              (product) =>
                product.id === appearanceProduct ||
                (!appearanceProduct &&
                  product.category_id === appearanceCategory &&
                  product.is_published),
            )
            .slice(0, 1)
            .map((product) => (
              <div key={product.id} className="max-w-sm">
                <p className="mb-2 font-bold">Product appearance preview</p>
                <DiscoveryCard
                  product={product}
                  topic={categories.find((category) => category.id === product.category_id)?.name}
                  appearance={{
                    ...value.categoryAppearance?.[product.category_id],
                    ...value.productAppearance?.[product.id],
                  }}
                />
              </div>
            ))}
          {products
            .filter((product) => product.id === appearanceProduct)
            .map((product) => (
              <SocialMetadataFields
                key={product.id}
                title={`Would You Buy This? ${product.title}`}
                description={product.short_description}
                image={resolveProductImage(product.primary_image_url)}
                value={value.productAppearance?.[product.id]?.social}
                onChange={(social) =>
                  setValue((old) => ({
                    ...old,
                    productAppearance: {
                      ...old.productAppearance,
                      [product.id]: { ...old.productAppearance?.[product.id], social },
                    },
                  }))
                }
              />
            ))}
        </fieldset>
        <h3 className="font-display text-lg uppercase">Category cards</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map((category) => {
            const custom = value.categories[category.id];
            const src =
              custom?.image && (previewImages[custom.image] ?? resolveProductImage(custom.image));
            return (
              <fieldset key={category.id} className="min-w-0 space-y-3 p-3 brutal-border">
                <legend className="px-2 font-bold">{category.name}</legend>
                <div
                  className={`editorial-color-${custom?.color ?? "cyan"} p-2 font-display uppercase`}
                >
                  {src && (
                    <img alt="" src={src} className="mb-2 aspect-video w-full object-cover" />
                  )}
                  {category.name}
                </div>
                <label>
                  Category color
                  <select
                    value={custom?.color ?? "cyan"}
                    className={field}
                    onChange={(e) =>
                      updateCategory(category.id, {
                        color: accentColors.find((color) => color === e.target.value) ?? "cyan",
                      })
                    }
                  >
                    {accentColors.map((color) => (
                      <option key={color}>{color}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Category image URL
                  <input
                    className={field}
                    value={custom?.image ?? ""}
                    onChange={(e) => updateCategory(category.id, { image: e.target.value })}
                  />
                </label>
                <label>
                  Upload category image
                  <input
                    className={field}
                    type="file"
                    accept={Object.keys(imageTypes).join(",")}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file)
                        void upload(file, (ref) => updateCategory(category.id, { image: ref }));
                      e.target.value = "";
                    }}
                  />
                </label>
              </fieldset>
            );
          })}
        </div>
        <fieldset className="min-w-0 space-y-3 border-t border-ink/30 pt-4">
          <legend className="font-display">Homepage promotions</legend>
          <label className="block max-w-md">
            Promotional tile
            <select
              className={field}
              value={promotionKey}
              onChange={(event) => setPromotionKey(event.target.value as EditorialPromotionKey)}
            >
              {editorialPromotionKeys.map((id) => (
                <option key={id} value={id}>
                  {getEditorialPromotion(id).title}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Promotion title
              <input
                className={field}
                maxLength={52}
                value={promotion.title}
                onChange={(event) => updatePromotion({ title: event.target.value })}
              />
            </label>
            <label>
              Promotion description
              <input
                className={field}
                maxLength={92}
                value={promotion.subtitle}
                onChange={(event) => updatePromotion({ subtitle: event.target.value })}
              />
            </label>
            <label>
              Promotion destination
              <input
                className={field}
                value={promotion.href}
                onChange={(event) => updatePromotion({ href: event.target.value })}
              />
            </label>
            <label>
              Promotion background
              <select
                className={field}
                value={promotion.color}
                onChange={(event) =>
                  updatePromotion({ color: event.target.value as EditorialPromotion["color"] })
                }
              >
                {accentColors.map((color) => (
                  <option key={color} value={color}>
                    {color}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Promotion image URL
              <input
                className={field}
                value={promotion.image}
                placeholder="Use the original artwork"
                onChange={(event) => updatePromotion({ image: event.target.value })}
              />
            </label>
            <label>
              Upload promotion image
              <input
                className={field}
                type="file"
                accept={Object.keys(imageTypes).join(",")}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void upload(file, (image) => updatePromotion({ image }));
                  event.target.value = "";
                }}
              />
            </label>
            <label>
              Order within its group
              <input
                className={field}
                type="number"
                min={0}
                max={100}
                value={promotion.order}
                onChange={(event) => updatePromotion({ order: Number(event.target.value) })}
              />
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={promotion.visible}
                onChange={(event) => updatePromotion({ visible: event.target.checked })}
              />
              Show promotion
            </label>
          </div>
          {promotion.image && (
            <img
              src={previewImages[promotion.image] ?? resolveProductImage(promotion.image)}
              alt="Promotional image preview"
              className="max-h-28 max-w-full object-contain"
            />
          )}
        </fieldset>
        <fieldset className="min-w-0 space-y-3 border-t border-ink/30 pt-4">
          <legend className="font-display">Gift collection navigation</legend>
          <div className="landing-discovery">
            <DiscoveryCollections config={value.discoveryCollections} />
          </div>
          {discoveryCollectionKeys.map((id) => {
            const defaults = defaultDiscoveryCollections[id];
            const block = value.discoveryCollections?.[id] ?? defaults;
            const update = (patch: Partial<typeof block>) =>
              setValue((old) => ({
                ...old,
                discoveryCollections: { ...old.discoveryCollections, [id]: { ...block, ...patch } },
              }));
            return (
              <fieldset
                key={id}
                className="grid min-w-0 gap-3 border border-ink/25 p-3 sm:grid-cols-2"
              >
                <legend className="font-bold">{defaults.title}</legend>
                <label>
                  Title
                  <input
                    className={field}
                    value={block.title}
                    maxLength={44}
                    onChange={(e) => update({ title: e.target.value })}
                  />
                </label>
                <label>
                  Supporting text
                  <input
                    className={field}
                    value={block.subtitle}
                    maxLength={70}
                    onChange={(e) => update({ subtitle: e.target.value })}
                  />
                </label>
                <label>
                  Destination
                  <input
                    className={field}
                    value={block.href}
                    onChange={(e) => update({ href: e.target.value })}
                  />
                </label>
                <label>
                  Color
                  <select
                    className={field}
                    value={block.color}
                    onChange={(e) => update({ color: e.target.value as typeof block.color })}
                  >
                    {accentColors.map((color) => (
                      <option key={color} value={color}>
                        {color}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Image URL
                  <input
                    className={field}
                    value={block.image}
                    onChange={(e) => update({ image: e.target.value })}
                  />
                </label>
                <label>
                  Upload collection image
                  <input
                    className={field}
                    type="file"
                    accept={Object.keys(imageTypes).join(",")}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void upload(file, (ref) => update({ image: ref }));
                      e.target.value = "";
                    }}
                  />
                </label>
              </fieldset>
            );
          })}
        </fieldset>
        <label className="block max-w-md">
          Public contact email
          <input
            className={field}
            type="email"
            value={value.contactEmail}
            onChange={(e) => setValue({ ...value, contactEmail: e.target.value })}
          />
        </label>
        <Button type="submit" variant="brutalBlack">
          {busy ? "Working…" : "Save Homepage Design"}
        </Button>
      </fieldset>
      <fieldset className="space-y-3 border-t border-ink/30 pt-4">
        <legend className="font-display">About Us team photos</legend>
        {[0, 1, 2].map((index) => {
          const team = value.aboutTeam ?? [];
          const member = team[index] ?? { name: "", role: "", image: "" };
          const update = (patch: Partial<typeof member>) =>
            setValue((old) => ({
              ...old,
              aboutTeam: [0, 1, 2].map((position) => ({
                ...(old.aboutTeam?.[position] ?? { name: "", role: "", image: "" }),
                ...(position === index ? patch : {}),
              })),
            }));
          return (
            <fieldset
              className="grid gap-3 rounded border border-ink/25 p-3 sm:grid-cols-3"
              key={index}
            >
              <legend className="font-bold">Team photo {index + 1}</legend>
              <label>
                Name
                <input
                  className={field}
                  maxLength={80}
                  value={member.name}
                  onChange={(event) => update({ name: event.target.value })}
                />
              </label>
              <label>
                Role
                <input
                  className={field}
                  maxLength={100}
                  value={member.role}
                  onChange={(event) => update({ role: event.target.value })}
                />
              </label>
              <label>
                Photo URL
                <input
                  className={field}
                  value={member.image}
                  onChange={(event) => update({ image: event.target.value })}
                />
              </label>
              <label>
                Upload team photo
                <input
                  className={field}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void upload(file, (image) => update({ image }));
                  }}
                />
              </label>
            </fieldset>
          );
        })}
      </fieldset>
      <fieldset className="grid gap-3 border-t border-ink/30 pt-4 sm:grid-cols-4">
        <legend className="font-display">Show Yo Stuff section</legend>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={community.visible}
            onChange={(event) => setCommunity({ visible: event.target.checked })}
          />{" "}
          Visible
        </label>
        <label>
          Homepage order
          <input
            className={field}
            type="number"
            min={0}
            max={100}
            value={community.order}
            onChange={(event) => setCommunity({ order: Number(event.target.value) })}
          />
        </label>
        <label>
          Photo limit
          <input
            className={field}
            type="number"
            min={2}
            max={8}
            value={community.limit}
            onChange={(event) => setCommunity({ limit: Number(event.target.value) })}
          />
        </label>
        <label>
          Section color
          <select
            className={field}
            value={community.color}
            onChange={(event) =>
              setCommunity({ color: event.target.value as typeof community.color })
            }
          >
            <option>cyan</option>
            <option>yellow</option>
            <option>pink</option>
          </select>
        </label>
      </fieldset>
      <EditorialPlacementFields
        sections={value.articleSections}
        ads={value.ads}
        setSections={(articleSections) => setValue((old) => ({ ...old, articleSections }))}
        setAds={(ads) => setValue((old) => ({ ...old, ads }))}
        upload={upload}
        uploadedPreviews={previewImages}
      />
    </form>
  );
}
