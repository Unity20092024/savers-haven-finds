import { createFileRoute } from "@tanstack/react-router";
import { InfoPage } from "@/components/storefront/InfoPage";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: "Terms — Savers Haven" }] }),
  component: () => <InfoPage page="terms" />,
});
