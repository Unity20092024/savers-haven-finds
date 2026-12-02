import { parse } from "csv-parse/sync";
import { productInputSchema, slugifyProduct } from "./deals-logic";

const required = [
  "title",
  "category_slug",
  "retailer_slug",
  "short_description",
  "full_description",
  "price_display",
  "affiliate_url",
  "primary_image_url",
];
const allowed = [...required, "slug", "original_price_display", "is_published", "gallery_images"];

export function parseCatalogCsv(
  csv: string,
  categories: { id: string; slug: string }[],
  retailers: { id: string; slug: string; name: string }[],
) {
  const rows: Record<string, string>[] = parse(csv, {
    bom: true,
    trim: true,
    skip_empty_lines: true,
    max_record_size: 10_000,
    columns(headers: string[]) {
      if (new Set(headers).size !== headers.length) throw new Error("CSV headers must be unique.");
      const missing = required.filter((field) => !headers.includes(field));
      if (missing.length) throw new Error(`Missing columns: ${missing.join(", ")}.`);
      const unknown = headers.filter((field) => !allowed.includes(field));
      if (unknown.length) throw new Error(`Unsupported columns: ${unknown.join(", ")}.`);
      return headers;
    },
  });
  if (rows.length < 1 || rows.length > 250)
    throw new Error("Import between 1 and 250 products at a time.");
  const slugs = new Set<string>();
  const byCategory = new Map(categories.map(({ slug, id }) => [slug, id]));
  const byRetailer = new Map(retailers.map((retailer) => [retailer.slug, retailer]));
  return rows.map((row, index) => {
    const category = byCategory.get(row["category_slug"] ?? "");
    const retailer = byRetailer.get(row["retailer_slug"] ?? "");
    const visible = row["is_published"]?.toLowerCase() ?? "";
    if (!category || !retailer)
      throw new Error(`Row ${index + 2}: use existing category and retailer slugs.`);
    if (!["", "true", "false"].includes(visible))
      throw new Error(`Row ${index + 2}: visibility must be true or false.`);
    const slug = row["slug"] || slugifyProduct(row["title"] ?? "");
    if (slugs.has(slug)) throw new Error(`Row ${index + 2}: duplicate product slug "${slug}".`);
    slugs.add(slug);
    const validation = productInputSchema.safeParse({
      ...row,
      slug,
      category_id: category,
      retailer_id: retailer.id,
      merchant_name: retailer.name,
      is_published: visible === "true",
      original_price_display: row["original_price_display"] || null,
      gallery_images: (row["gallery_images"] ?? "")
        .split("|")
        .map((image) => image.trim())
        .filter(Boolean),
    });
    if (!validation.success)
      throw new Error(
        `Row ${index + 2}: ${validation.error.issues[0]?.message ?? "Invalid product."}`,
      );
    const product = validation.data;
    return {
      slug,
      category_id: category,
      retailer_id: retailer.id,
      merchant_name: retailer.name,
      title: product.title,
      short_description: product.short_description,
      full_description: product.full_description,
      price_display: product.price_display,
      original_price_display: product.original_price_display ?? null,
      affiliate_url: product.affiliate_url,
      primary_image_url: product.primary_image_url,
      gallery_images: product.gallery_images,
      is_published: product.is_published,
    };
  });
}
