import { createFileRoute } from "@tanstack/react-router";
import { Discovery } from "@/components/storefront/Discovery";
import { discoveryRoute } from "@/lib/discovery-route";

export const Route = createFileRoute("/search")({
  ...discoveryRoute,
  head: () => ({ meta: [{ title: "Search Finds — Savers Haven" }] }),
  component: Page,
});

function Page() {
  return (
    <Discovery
      catalog={Route.useLoaderData()}
      search={Route.useSearch()}
      path="/search"
      title="Search Finds"
      word="SEARCH"
    />
  );
}
