import { z } from "zod";
import type { QueryClient } from "@tanstack/react-query";
import { getStorefrontCatalog } from "./deals.functions";
import { publicSettings } from "./storefront-settings";

const priceFilter = z
  .union([z.string(), z.number()])
  .transform((value) => {
    const number = typeof value === "string" && !value.trim() ? NaN : Number(value);
    return Number.isFinite(number) && number >= 0 ? number : undefined;
  })
  .optional()
  .catch(undefined);

const discoverySearch = z.object({
  q: z.string().max(160).catch("").optional(),
  category: z.string().max(100).catch("").optional(),
  retailer: z.string().max(100).catch("").optional(),
  sort: z
    .enum(["featured", "popular", "newest", "price-asc", "price-desc"])
    .catch("featured")
    .optional(),
  min: priceFilter,
  max: priceFilter,
});
export type DiscoverySearch = z.output<typeof discoverySearch>;
export const discoveryRoute = {
  validateSearch: (search: Record<string, unknown>) => discoverySearch.parse(search),
  loader: async ({ context }: { context: { queryClient: QueryClient } }) => {
    const [catalog] = await Promise.all([
      getStorefrontCatalog(),
      context.queryClient.ensureQueryData(publicSettings),
    ]);
    return catalog;
  },
};
