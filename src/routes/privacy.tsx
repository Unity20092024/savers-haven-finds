import { createFileRoute } from "@tanstack/react-router";
import { InfoPage } from "@/components/storefront/InfoPage";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "Privacy — Savers Haven" }] }),
  component: () => <InfoPage page="privacy" />,
});
