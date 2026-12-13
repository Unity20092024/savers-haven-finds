import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getPublicSiteSettingsFn, getStorefrontCatalog } from "./deals.functions";
import { getPublishedArticlesFn } from "./articles.functions";
import { planHomepage, readDesign } from "./editorial";

export const loadDesignPlayground = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const hostname = new URL(getRequest().url).hostname;
    const isIsolated = hostname === "localhost" || hostname === "127.0.0.1";
    if (!isIsolated && hostname !== "codex-ui-refinement-savers-haven.buzza2026.workers.dev")
      return null;
    setResponseHeader("Cache-Control", "private, no-store");
    const role = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (role.error || role.data !== true) return null;
    const [catalog, settings, editorial] = await Promise.all([
      getStorefrontCatalog(),
      getPublicSiteSettingsFn(),
      getPublishedArticlesFn({ data: { limit: 3 } }),
    ]);
    const design = readDesign(settings["homepage_design"]);
    return {
      current: planHomepage(catalog.homepageSections, design, catalog.products)
        .filter((section) => section.items.length > 0)
        .slice(0, 2)
        .map((section) => ({ ...section, items: section.items.slice(0, 3) })),
      products: catalog.products.slice(0, 12),
      categories: catalog.categories,
      design,
      editorial,
      isIsolated,
    };
  });
