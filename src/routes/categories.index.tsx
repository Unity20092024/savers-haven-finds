import { createFileRoute } from "@tanstack/react-router";
import { CategoryCards, StorefrontPage } from "@/components/storefront/Discovery";
import { publicSettings } from "@/lib/storefront-settings";
import { readDesign } from "@/lib/editorial";
import { getStorefrontCatalog } from "@/lib/deals.functions";

export const Route = createFileRoute("/categories/")({
  loader: ({ context }) =>
    Promise.all([getStorefrontCatalog(), context.queryClient.ensureQueryData(publicSettings)]),
  head: () => ({ meta: [{ title: "Shop by Category — Savers Haven" }] }),
  component: Page,
});

function Page() {
  const [catalog, settings] = Route.useLoaderData();
  return (
    <StorefrontPage title="Shop by Category" word="BROWSE">
      <CategoryCards catalog={catalog} design={readDesign(settings.settings["homepage_design"])} />
    </StorefrontPage>
  );
}
