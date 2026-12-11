import { createFileRoute } from "@tanstack/react-router";
import { Discovery } from "@/components/storefront/Discovery";
import { discoveryRoute } from "@/lib/discovery-route";

export const Route = createFileRoute("/featured")({
  ...discoveryRoute,
  head: () => ({ meta: [{ title: "Featured Finds — Savers Haven" }] }),
  component: Page,
});

function Page() {
  return (
    <Discovery
      catalog={Route.useLoaderData()}
      search={Route.useSearch()}
      path="/featured"
      title="Featured Finds"
      word="FEATURED"
      collection="featured"
    />
  );
}
