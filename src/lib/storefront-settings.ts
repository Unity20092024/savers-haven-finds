import { queryOptions } from "@tanstack/react-query";
import { getPublicSiteSettingsFn } from "./deals.functions";

export const publicSettings = queryOptions({
  queryKey: ["public-site-settings"],
  queryFn: async () => ({ settings: await getPublicSiteSettingsFn(), fetchedAt: Date.now() }),
  staleTime: 30_000,
});
