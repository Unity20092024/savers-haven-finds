import { z } from "zod";

export const seoKinds = ["product", "article", "poll", "quiz", "discussion", "challenge"] as const;
export const seoKind = z.enum(seoKinds);
export const seoSlug = z
  .string()
  .trim()
  .max(140)
  .regex(/^(?:[a-z0-9][a-z0-9-]*)?$/, {
    message: "Use lowercase letters, numbers and hyphens.",
  });
export const seoStatus = z.enum(["published", "draft", "scheduled"]);
const quality = z.enum(["complete", "partial", "missing"]);
export const seoListSearch = z.object({
  kind: seoKind.catch("product").default("product"),
  q: z.string().trim().max(120).catch("").default(""),
  status: seoStatus.or(z.literal("")).catch("").default(""),
  category: z.string().trim().max(120).catch("").default(""),
  quality: quality.or(z.literal("")).catch("").default(""),
  sort: z.enum(["newest", "oldest", "title"]).catch("newest").default("newest"),
  page: z.number().int().min(1).max(1_000_000).catch(1).default(1),
  size: z
    .union([z.literal(10), z.literal(25), z.literal(50)])
    .catch(25)
    .default(25),
});
export type SeoListSearch = z.infer<typeof seoListSearch>;
export type SeoKind = z.infer<typeof seoKind>;
export const seoPage = z.object({
  rows: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      slug: z.string(),
      category: z.string(),
      status: seoStatus,
      quality,
    }),
  ),
  total: z.number().int().nonnegative(),
  complete: z.number().int().nonnegative(),
  partial: z.number().int().nonnegative(),
  missing: z.number().int().nonnegative(),
});

export function seoPublicPath(kind: SeoKind, id: string, slug: string) {
  if (kind === "product") return "/deals/" + encodeURIComponent(slug);
  if (kind === "article") return "/articles/" + encodeURIComponent(slug);
  return slug && slug !== id
    ? "/community?story=" + encodeURIComponent(slug)
    : "/community?activity=" + encodeURIComponent(id);
}
