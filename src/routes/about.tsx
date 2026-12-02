import { createFileRoute } from "@tanstack/react-router";
import { InfoPage } from "@/components/storefront/InfoPage";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "About — Savers Haven" }] }),
  component: () => <InfoPage page="about" />,
});
