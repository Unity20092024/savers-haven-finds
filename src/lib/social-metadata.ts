import { z } from "zod";
import { isArticleMediaPath } from "./article-media";

const publicUrl = z
  .string()
  .trim()
  .max(1200)
  .refine((value) => {
    if (!value) return true;
    const url = URL.parse(value);
    return url?.protocol === "https:" && !url.username && !url.password;
  }, "Use an HTTPS URL.");

const socialImage = z.union([
  publicUrl,
  z
    .string()
    .max(1200)
    .refine(
      (value) => value.startsWith("storage:") && isArticleMediaPath(value.slice(8)),
      "Choose a stored article image.",
    ),
]);
const cropPosition = z.enum(["top", "center", "bottom"]);
export function socialImageSource(value: string) {
  return value.startsWith("storage:") && isArticleMediaPath(value.slice(8))
    ? `/api/public/media/${value.slice(8)}`
    : value;
}

const previewContent = z.object({
  title: z.string().trim().max(120).optional(),
  description: z.string().trim().max(300).optional(),
  image: socialImage.optional(),
  crop: cropPosition.optional(),
});

export const socialMetadataSchema = previewContent.extend({
  automatic: z.boolean().optional(),
  seoTitle: z.string().trim().max(120).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  canonical: publicUrl.optional(),
  noindex: z.boolean().optional(),
  secondaryKeywords: z.string().trim().max(300).optional(),
  focusKeyword: z.string().trim().max(80).optional(),
  imageAlt: z.string().trim().max(180).optional(),
  caption: z.string().trim().max(400).optional(),
  x: previewContent
    .extend({
      imageAlt: z.string().trim().max(180).optional(),
      card: z.enum(["summary", "summary_large_image"]).optional(),
    })
    .optional(),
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
  const picture = image ? URL.parse(socialImageSource(image), origin) : null;
  const xImage = settings?.x?.image || image;
  const xPicture = xImage ? URL.parse(socialImageSource(xImage), origin) : null;
  return {
    links: [{ rel: "canonical", href: url }],
    meta: [
      ...(settings?.noindex ? [{ name: "robots", content: "noindex, follow" }] : []),
      { name: "twitter:card", content: settings?.x?.card ?? "summary_large_image" },
      { name: "twitter:title", content: settings?.x?.title || title },
      { name: "twitter:description", content: settings?.x?.description || description },
      ...(xPicture &&
      ["http:", "https:"].includes(xPicture.protocol) &&
      !xPicture.username &&
      !xPicture.password
        ? [
            { name: "twitter:image", content: xPicture.href },
            {
              name: "twitter:image:alt",
              content: settings?.x?.imageAlt || settings?.imageAlt || imageAlt,
            },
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
