import { createFileRoute } from "@tanstack/react-router";
import { Discovery } from "@/components/storefront/Discovery";
import { discoveryRoute } from "@/lib/discovery-route";

export const Route = createFileRoute("/today")({
  ...discoveryRoute,
  head: () => ({ meta: [{ title: "Today's Deals — Savers Haven" }] }),
  component: Page,
});

function Page() {
  return (
    <Discovery
      catalog={Route.useLoaderData()}
      search={Route.useSearch()}
      path="/today"
      title="Today's Deals"
      word="SAVINGS"
      collection="todays_deals"
    />
  );
}
