import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CategoryCards, DiscoveryCard } from "@/components/storefront/Discovery";
import { EditorialHeading, EditorialLayout } from "@/components/storefront/Editorial";
import { resolveProductImage } from "@/lib/product-images";
import { supabase } from "@/integrations/supabase/client";
import { saveHomepageDesignFn } from "@/lib/deals.functions";
import {
  HOMEPAGE_SECTION_KEYS,
  type CategoryItem,
  type HomepageSectionItem,
  type ProductItem,
} from "@/lib/deals-logic";
import {
  accentColors,
  artOptions,
  borderIntensities,
  headingStyles,
  sectionSpacings,
  designProducts,
  editorialLayouts,
  homepageDesignSchema,
  imageRatios,
  imageShapes,
  sectionDefaults,
  type HomepageDesign,
  type SectionDesign,
} from "@/lib/editorial";
import { marqueeColors } from "@/lib/marquee";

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
  sections,
  products,
  categories,
}: {
  initial: HomepageDesign;
  sections: HomepageSectionItem[];
  products: ProductItem[];
  categories: CategoryItem[];
}) {
  const [value, setValue] = useState(initial);
  const [key, setKey] = useState(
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
  const matches = design ? designProducts(design, products) : [];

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
      const { error } = await bucket.upload(path, file, { contentType: file.type, upsert: false });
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
              {choose("alignment", "Alignment", ["left", "center", "right"])}
              {choose("accent", "Accent color", accentColors)}
              {choose("background", "Section background", marqueeColors)}
              {choose("headingStyle", "Heading style", headingStyles)}
              {choose("border", "Border intensity", borderIntensities)}
              {choose("spacing", "Layout spacing", sectionSpacings)}
              {choose("layout", "Card layout", editorialLayouts)}
              {choose("shape", "Thumbnail shape", imageShapes)}
              {choose("ratio", "Image aspect ratio", imageRatios)}
              {choose("source", "Content source", [...HOMEPAGE_SECTION_KEYS, "all"])}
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
            {design.ordering === "manual" && (
              <div className="space-y-2">
                <label className="block">
                  Featured products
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
              {choose("art", "Decorative sticker", ["", ...artOptions])}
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
            <div className="min-w-0 space-y-3 border-t-4 border-ink pt-4">
              <p className="font-display uppercase">
                Live preview {design.visible ? "" : "(hidden on homepage)"}
              </p>
              <EditorialHeading design={preview} preview />
              {design.layout === "categories" ? (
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
                <EditorialLayout design={preview}>
                  {matches.map((product, index) => (
                    <DiscoveryCard
                      key={product.id}
                      product={product}
                      design={preview}
                      lead={preview.layout === "mosaic" && index === 0}
                      rank={preview.layout === "ranked" ? index + 1 : undefined}
                    />
                  ))}
                </EditorialLayout>
              )}
            </div>
          </>
        )}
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
    </form>
  );
}
