import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ArticleContent } from "@/components/articles/ArticleContent";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { articleEditorDataFn } from "@/lib/articles.functions";
import { initialAdminPage } from "@/lib/admin-pagination";
import { articleSchema } from "@/lib/articles";
import { useMemberId } from "@/lib/community";

export const Route = createFileRoute("/_authenticated/article-preview")({
  validateSearch: z.object({ id: z.uuid().optional().catch(undefined) }),
  head: () => ({
    meta: [{ title: "Private article preview" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: PrivateArticlePreview,
});
function PrivateArticlePreview() {
  const { user } = Route.useRouteContext();
  const member = useMemberId();
  const { id } = Route.useSearch();
  const query = useQuery({
    queryKey: ["article-private-preview", user.id, id],
    enabled: member === user.id,
    queryFn: () => articleEditorDataFn({ data: { ...initialAdminPage, id } }),
  });
  const authorized = query.data?.authorized ? query.data : undefined;
  const saved = authorized?.selected;
  let draft;
  if (authorized && saved && typeof window !== "undefined") {
    try {
      const value = localStorage.getItem(`savers-editor:${user.id}:${saved.id}`);
      if (value) {
        const result = articleSchema.safeParse(JSON.parse(value));
        if (result.success && result.data.id === saved.id) draft = result.data;
      }
    } catch {
      /* The saved record is still available if local storage is disabled. */
    }
  }
  return (
    <StorefrontPage title="Private article preview">
      {query.isPending && <p role="status">Checking access…</p>}
      {query.isError && <p role="alert">Preview is unavailable.</p>}
      {query.data?.authorized === false && <p role="alert">Administrator access required.</p>}
      {authorized && !saved && <p role="alert">This preview is unavailable.</p>}
      {authorized && saved && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
            <a
              className="inline-flex min-h-11 items-center underline"
              href={`/articles-admin?article=${saved.id}`}
            >
              Back to article editor
            </a>
            <p>{draft ? "Browser draft" : "Saved version"}</p>
          </div>
          <ArticleContent
            article={draft ?? saved}
            globals={authorized.defaults}
            views={saved.view_count}
            privatePreview
          />
        </>
      )}
    </StorefrontPage>
  );
}
