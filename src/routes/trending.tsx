import { createFileRoute } from "@tanstack/react-router";
import { Discovery } from "@/components/storefront/Discovery";
import { discoveryRoute } from "@/lib/discovery-route";

export const Route = createFileRoute("/trending")({
  ...discoveryRoute,
  head: () => ({ meta: [{ title: "Trending Finds — Savers Haven" }] }),
  component: Page,
});

function Page() {
  return (
    <Discovery
      catalog={Route.useLoaderData()}
      search={Route.useSearch()}
      path="/trending"
      title="Trending Finds"
      word="TRENDING"
      collection="trending"
    />
  );
}
