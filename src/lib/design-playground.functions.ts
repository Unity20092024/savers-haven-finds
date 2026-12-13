import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getPublicSiteSettingsFn, getStorefrontCatalog } from "./deals.functions";
import { getPublishedArticlesFn } from "./articles.functions";
import { loadCommunityActivities } from "./community-activities.functions";
import { readDesign } from "./editorial";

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
    const [catalog, settings, editorial, community] = await Promise.all([
      getStorefrontCatalog(),
      getPublicSiteSettingsFn(),
      getPublishedArticlesFn({ data: { limit: 2 } }),
      loadCommunityActivities({ data: {} }).catch(() => null),
    ]);
    const design = readDesign(settings["homepage_design"]);
    return {
      products: catalog.products
        .filter(
          (product) =>
            !/^test(?: product)?$/i.test(product.title.trim()) &&
            !/^test(?:-product)?(?:-[a-f0-9]{4,})?$/i.test(product.slug),
        )
        .slice(0, 16),
      activities: community?.activities ?? [],
      categories: catalog.categories,
      design,
      editorial,
      isIsolated,
    };
  });
