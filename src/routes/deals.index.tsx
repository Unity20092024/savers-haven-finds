import { createFileRoute } from "@tanstack/react-router";
import { Discovery } from "@/components/storefront/Discovery";
import { discoveryRoute } from "@/lib/discovery-route";

export const Route = createFileRoute("/deals/")({
  ...discoveryRoute,
  head: () => ({ meta: [{ title: "All Finds — Savers Haven" }] }),
  component: Page,
});

function Page() {
  return (
    <Discovery
      catalog={Route.useLoaderData()}
      search={Route.useSearch()}
      path="/deals"
      title="All Finds"
      word="DISCOVER"
    />
  );
}
