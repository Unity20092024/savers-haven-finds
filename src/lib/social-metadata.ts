import { z } from "zod";

export const socialMetadataSchema = z.object({
  title: z.string().trim().max(120).optional(),
  description: z.string().trim().max(300).optional(),
  image: z
    .string()
    .trim()
    .max(1200)
    .refine((value) => {
      if (!value) return true;
      const url = URL.parse(value);
      return url?.protocol === "https:" && !url.username && !url.password;
    }, "Use an HTTPS image URL.")
    .optional(),
  automatic: z.boolean().optional(),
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

export function socialHead({
  origin,
  path,
  type,
  title,
  description,
  image,
  imageAlt,
  size,
}: {
  origin: string;
  path: string;
  type: "product" | "article";
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  size?: { width: number; height: number } | undefined;
}) {
  const url = new URL(path, origin).href;
  const picture = image ? URL.parse(image, origin) : null;
  return {
    links: [{ rel: "canonical", href: url }],
    meta: [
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
            { property: "og:image:alt", content: imageAlt },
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
