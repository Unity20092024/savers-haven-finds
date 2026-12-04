import { queryOptions } from "@tanstack/react-query";
import { getAffiliatePartners } from "./affiliate-partners.functions";

export const affiliatePartnersQuery = queryOptions({
  queryKey: ["affiliate-partners"],
  queryFn: () => getAffiliatePartners(),
});
