import { queryOptions } from "@tanstack/react-query";
import { getAffiliatePartners } from "./affiliate-partners.functions";
import { initialAdminPage } from "./admin-pagination";

export const affiliatePartnersQuery = (retailerId: string) =>
  queryOptions({
    queryKey: ["affiliate-partners", retailerId],
    queryFn: () =>
      getAffiliatePartners({
        data: {
          ...initialAdminPage,
          size: 50,
          networkPage: 1,
          activeOnly: false,
          picker: true,
          retailerId,
        },
      }),
  });
