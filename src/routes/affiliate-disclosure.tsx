import { createFileRoute } from "@tanstack/react-router";
import { InfoPage } from "@/components/storefront/InfoPage";

export const Route = createFileRoute("/affiliate-disclosure")({
  head: () => ({ meta: [{ title: "Affiliate Disclosure — Savers Haven" }] }),
  component: () => <InfoPage page="affiliate-disclosure" />,
});
