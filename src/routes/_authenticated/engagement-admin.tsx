import { ManagementFilters } from "@/components/admin/ManagementFilters";
import { ManagementPagination } from "@/components/admin/ManagementPagination";
import { initialAdminPage } from "@/lib/admin-pagination";
import { AdminNavigation } from "@/components/admin/AdminNavigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { Button } from "@/components/ui/button";
import { useMemberId } from "@/lib/community";
import {
  addHistoricalEngagement,
  engagementAdminData,
  type HistoricalEngagementInput,
} from "@/lib/engagement-admin.functions";

export const Route = createFileRoute("/_authenticated/engagement-admin")({
  head: () => ({
    meta: [{ title: "Engagement records — Savers Haven" }, { name: "robots", content: "noindex" }],
  }),
  component: EngagementAdmin,
});
const empty = {
  subject_kind: "product",
  subject_id: "",
  metric: "views",
  window_start: "",
  window_end: "",
  total: 0,
  evidence: "",
  reason: "",
  supersedes_id: null,
} satisfies HistoricalEngagementInput;
const field = "mt-1 block w-full min-w-0 rounded border border-ink/40 bg-paper p-2";

function EngagementAdmin() {
  const { user } = Route.useRouteContext();
  const member = useMemberId();
  const [page, setPage] = useState(initialAdminPage);
  const [historyPage, setHistoryPage] = useState(1);
  const query = useQuery({
    queryKey: ["engagement-admin", user.id, page, historyPage],
    placeholderData: (previous) => previous,
    enabled: member === user.id,
    queryFn: () => engagementAdminData({ data: { ...page, historyPage } }),
  });
  const [entry, setEntry] = useState<HistoricalEngagementInput>(empty);
  const [busy, setBusy] = useState(false);
  const data = member === user.id ? query.data : undefined;
  const patch = <K extends keyof HistoricalEngagementInput>(
    key: K,
    value: HistoricalEngagementInput[K],
  ) => setEntry((old) => ({ ...old, [key]: value }));
  const correction = !!entry.supersedes_id;
  const subjects =
    entry.subject_kind === "product"
      ? data?.authorized && data.products
      : data?.authorized && data.articles;
  return (
    <StorefrontPage title="Engagement records">
      <Link to="/admin" className="font-bold underline">
        Back to admin
      </Link>
      {query.isPending && <p role="status">Loading engagement records…</p>}
      {query.isError && <p role="alert">Engagement records are currently unavailable.</p>}
      {data?.authorized === false && <p role="alert">Administrator access required.</p>}
      {data?.authorized && (
        <>
          <ManagementFilters
            label="Search product or article title"
            value={page}
            onChange={setPage}
          />
          {!query.isPlaceholderData && (
            <ManagementPagination
              page={page.page}
              size={page.size}
              total={data.subjectTotal}
              onPage={(next) => setPage({ ...page, page: next })}
            />
          )}

          <AdminNavigation current="Engagement & Audit" />
          <section className="space-y-3 rounded-lg border border-ink/25 bg-paper p-4">
            <h2 className="font-display text-xl">Recorded activity</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Actual product engagement</caption>
                <thead>
                  <tr>
                    {["Product", "Upvotes", "Downvotes", "Views", "Comments", "Saves"].map(
                      (label) => (
                        <th key={label} scope="col" className="p-2">
                          {label}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((product) => {
                    const row = data.totals.find((item) => item.product_id === product.id);
                    return (
                      <tr key={product.id} className="border-t border-ink/15">
                        <th scope="row" className="p-2">
                          {product.title}
                        </th>
                        {[row?.upvotes, row?.downvotes, row?.views, row?.comments, row?.saves].map(
                          (count, index) => (
                            <td key={index} className="p-2">
                              {count ?? 0}
                            </td>
                          ),
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!!data.articles.length && (
              <ul className="space-y-1">
                {data.articles.map((article) => (
                  <li key={article.id}>
                    {article.title} · {article.view_count} recorded views
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="space-y-4 rounded-lg border border-ink/25 bg-paper p-4">
            <h2 className="font-display text-xl">
              {correction ? "Correct a historical entry" : "Add a historical entry"}
            </h2>
            <p>
              Document figures from an identifiable source. Historical entries stay separate from
              current activity and rankings.
            </p>
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (busy) return;
                setBusy(true);
                try {
                  await addHistoricalEngagement({ data: entry });
                  setEntry(empty);
                  await query.refetch();
                  toast.success("Historical entry saved.");
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : "Could not save historical entry.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
              className="space-y-3"
            >
              <fieldset disabled={correction} className="grid gap-3 sm:grid-cols-3">
                <label>
                  Content type
                  <select
                    value={entry.subject_kind}
                    className={field}
                    onChange={(event) =>
                      setEntry((old) => ({
                        ...old,
                        subject_kind: event.target.value === "article" ? "article" : "product",
                        subject_id: "",
                        metric: "views",
                      }))
                    }
                  >
                    <option value="product">Product</option>
                    <option value="article">Article</option>
                  </select>
                </label>
                <label>
                  Content item
                  <select
                    value={entry.subject_id}
                    className={field}
                    required
                    onChange={(event) => patch("subject_id", event.target.value)}
                  >
                    <option value="">Select an item</option>
                    {entry.subject_id &&
                      subjects &&
                      !subjects.some((item) => item.id === entry.subject_id) && (
                        <option value={entry.subject_id}>
                          Selected content · {entry.subject_id.slice(0, 8)}
                        </option>
                      )}
                    {(subjects || []).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Metric
                  <select
                    className={field}
                    value={entry.metric}
                    onChange={(event) =>
                      patch("metric", event.target.value as HistoricalEngagementInput["metric"])
                    }
                  >
                    {(entry.subject_kind === "article"
                      ? ["views"]
                      : ["views", "upvotes", "downvotes", "comments", "saves"]
                    ).map((metric) => (
                      <option key={metric}>{metric}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Period starts
                  <input
                    type="date"
                    className={field}
                    required
                    value={entry.window_start}
                    onChange={(event) => patch("window_start", event.target.value)}
                  />
                </label>
                <label>
                  Period ends
                  <input
                    type="date"
                    className={field}
                    required
                    value={entry.window_end}
                    onChange={(event) => patch("window_end", event.target.value)}
                  />
                </label>
              </fieldset>
              <label className="block">
                Verified total
                <input
                  className={field}
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={entry.total}
                  onChange={(event) => patch("total", event.target.valueAsNumber)}
                />
              </label>
              <label className="block">
                Source or audit reference
                <input
                  className={field}
                  required
                  minLength={5}
                  maxLength={600}
                  value={entry.evidence}
                  onChange={(event) => patch("evidence", event.target.value)}
                />
              </label>
              <label className="block">
                Reason
                <textarea
                  className={field}
                  required
                  minLength={5}
                  maxLength={600}
                  value={entry.reason}
                  onChange={(event) => patch("reason", event.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={busy} variant="brutalBlack">
                  Save historical entry
                </Button>
                {correction && (
                  <Button type="button" variant="outline" onClick={() => setEntry(empty)}>
                    Cancel correction
                  </Button>
                )}
              </div>
            </form>
          </section>
          <section className="space-y-3">
            <h2 className="font-display text-xl">Audit history</h2>
            {!query.isPlaceholderData && (
              <ManagementPagination
                page={historyPage}
                size={25}
                total={data.historyTotal}
                onPage={setHistoryPage}
              />
            )}
            {!data.history.length && <p>No historical entries yet.</p>}
            <ol className="space-y-3">
              {data.history.map((row) => {
                const superseded = data.superseded.includes(row.id);
                return (
                  <li key={row.id} className="space-y-1 rounded border border-ink/20 bg-paper p-3">
                    <p className="font-bold">
                      {row.subject_title} · {row.total} {row.metric}
                    </p>
                    <p>
                      {row.window_start} through {row.window_end}
                      {superseded ? " · Superseded" : row.supersedes_id ? " · Correction" : ""}
                    </p>
                    <p className="break-words">Source {row.evidence}</p>
                    <p className="break-words">{row.reason}</p>
                    <p className="break-all text-sm">
                      {row.created_at.slice(0, 10)} · {row.created_by}
                    </p>
                    {!superseded && (
                      <button
                        type="button"
                        className="font-bold underline"
                        onClick={() => {
                          setEntry({
                            subject_kind:
                              row.subject_kind as HistoricalEngagementInput["subject_kind"],
                            subject_id: row.subject_id,
                            metric: row.metric as HistoricalEngagementInput["metric"],
                            window_start: row.window_start,
                            window_end: row.window_end,
                            total: row.total,
                            evidence: row.evidence,
                            reason: "",
                            supersedes_id: row.id,
                          });
                        }}
                      >
                        Correct this entry
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}
    </StorefrontPage>
  );
}
