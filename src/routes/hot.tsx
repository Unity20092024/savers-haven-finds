import { createFileRoute } from "@tanstack/react-router";
import { Discovery } from "@/components/storefront/Discovery";
import { discoveryRoute } from "@/lib/discovery-route";

export const Route = createFileRoute("/hot")({
  ...discoveryRoute,
  head: () => ({ meta: [{ title: "What's Hot — Savers Haven" }] }),
  component: Hot,
});

function Hot() {
  return (
    <Discovery
      catalog={Route.useLoaderData()}
      search={Route.useSearch()}
      path="/hot"
      title="What's Hot"
      word="HOT"
      collection="hot"
    />
  );
}
