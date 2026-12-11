import { createFileRoute, notFound } from "@tanstack/react-router";
import { Discovery } from "@/components/storefront/Discovery";
import { discoveryRoute } from "@/lib/discovery-route";

export const Route = createFileRoute("/categories/$slug")({
  ...discoveryRoute,
  loader: async ({ params, context }) => {
    const catalog = await discoveryRoute.loader({ context });
    const category = catalog.categories.find((item) => item.slug === params.slug);
    if (!category) throw notFound();
    return { catalog, category };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.category.name ?? "Category"} — Savers Haven` }],
  }),
  component: Page,
});

function Page() {
  const { catalog, category } = Route.useLoaderData();
  return (
    <Discovery
      catalog={catalog}
      search={Route.useSearch()}
      path={`/categories/${encodeURIComponent(category.slug)}`}
      category={category.slug}
      title={category.name}
      word="CATEGORY"
    />
  );
}
