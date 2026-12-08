import { z } from "zod";

const publicUrl = z
  .string()
  .trim()
  .max(1200)
  .refine((value) => {
    if (!value) return true;
    const url = URL.parse(value);
    return url?.protocol === "https:" && !url.username && !url.password;
  }, "Use an HTTPS URL.");

const previewContent = z.object({
  title: z.string().trim().max(120).optional(),
  description: z.string().trim().max(300).optional(),
  image: publicUrl.optional(),
});

export const socialMetadataSchema = previewContent.extend({
  automatic: z.boolean().optional(),
  seoTitle: z.string().trim().max(120).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  canonical: publicUrl.optional(),
  noindex: z.boolean().optional(),
  focusKeyword: z.string().trim().max(80).optional(),
  imageAlt: z.string().trim().max(180).optional(),
  caption: z.string().trim().max(400).optional(),
  x: previewContent.optional(),
});
export type SocialMetadata = z.infer<typeof socialMetadataSchema>;

export function socialCopy(
  title: string,
  description: string,
  image: string,
  overrides: SocialMetadata = {},
) {
  return {
    title: overrides.automatic === false && overrides.title ? overrides.title : title,
    description: overrides.description || description || title,
    image: overrides.image || image,
  };
}

export function searchCopy(title: string, description: string, overrides?: SocialMetadata) {
  return {
    title: overrides?.seoTitle || title,
    description: overrides?.seoDescription || description,
  };
}

export function socialHead({
  origin,
  path,
  type,
  title,
  description,
  image,
  imageAlt,
  size,
  settings,
}: {
  origin: string;
  path: string;
  type: "product" | "article" | "website";
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  size?: { width: number; height: number } | undefined;
  settings?: SocialMetadata | undefined;
}) {
  const url = settings?.canonical || new URL(path, origin).href;
  const picture = image ? URL.parse(image, origin) : null;
  const xImage = settings?.x?.image || image;
  const xPicture = xImage ? URL.parse(xImage, origin) : null;
  return {
    links: [{ rel: "canonical", href: url }],
    meta: [
      ...(settings?.noindex ? [{ name: "robots", content: "noindex, follow" }] : []),
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: settings?.x?.title || title },
      { name: "twitter:description", content: settings?.x?.description || description },
      ...(xPicture &&
      ["http:", "https:"].includes(xPicture.protocol) &&
      !xPicture.username &&
      !xPicture.password
        ? [
            { name: "twitter:image", content: xPicture.href },
            { name: "twitter:image:alt", content: settings?.imageAlt || imageAlt },
          ]
        : []),
      { property: "og:type", content: type },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:site_name", content: "Savers Haven" },
      ...(picture &&
      ["http:", "https:"].includes(picture.protocol) &&
      !picture.username &&
      !picture.password
        ? [
            { property: "og:image", content: picture.href },
            { property: "og:image:alt", content: settings?.imageAlt || imageAlt },
            ...(size
              ? [
                  { property: "og:image:width", content: String(size.width) },
                  { property: "og:image:height", content: String(size.height) },
                ]
              : []),
          ]
        : []),
    ],
  };
}
