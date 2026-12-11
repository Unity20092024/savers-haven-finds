import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMemberId } from "@/lib/community";
import { addHistoricalEngagement, engagementAdminData } from "@/lib/engagement-admin.functions";

const field = "mt-1 block w-full min-w-0 rounded border border-ink/40 bg-paper p-2";
const metrics = ["views", "upvotes", "downvotes"] as const;
type Metric = (typeof metrics)[number];
const day = () => new Date().toISOString().slice(0, 10);

export function RecordEngagementPanel({
  kind,
  id,
}: {
  kind: "product" | "article";
  id?: string | undefined;
}) {
  const actor = useMemberId();
  const query = useQuery({
    queryKey: ["engagement-admin", actor],
    enabled: Boolean(actor && id),
    queryFn: () => engagementAdminData(),
  });
  const [metric, setMetric] = useState<Metric>("views");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [total, setTotal] = useState("");
  const [source, setSource] = useState("");
  const [reason, setReason] = useState("");
  const [previous, setPrevious] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const data = query.data?.authorized ? query.data : undefined;
  const product = data?.totals.find((row) => row.product_id === id);
  const views =
    kind === "article" ? data?.articles.find((row) => row.id === id)?.view_count : product?.views;
  const history =
    data?.history.filter((entry) => entry.subject_kind === kind && entry.subject_id === id) ?? [];
  const superseded = new Set(history.map((entry) => entry.supersedes_id));
  const clear = () => {
    setPrevious(null);
    setTotal("");
    setSource("");
    setReason("");
  };
  const number = Number(total);
  const valid =
    id &&
    start &&
    end &&
    end >= start &&
    end <= day() &&
    total.trim() &&
    Number.isSafeInteger(number) &&
    number >= 0 &&
    number <= 2_147_483_647 &&
    source.trim().length >= 5 &&
    reason.trim().length >= 5;
  async function save() {
    if (!valid || !id || busy) return;
    setBusy(true);
    try {
      await addHistoricalEngagement({
        data: {
          subject_kind: kind,
          subject_id: id,
          metric,
          window_start: start,
          window_end: end,
          total: number,
          evidence: source,
          reason,
          supersedes_id: previous,
        },
      });
      clear();
      await query.refetch();
      toast.success("Historical record saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the historical record.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset className="min-w-0 space-y-3 border-2 border-ink p-3">
      <legend className="px-2 font-display">Engagement Settings</legend>
      <p className="text-sm">
        Historical totals stay in the private audit log. Public counts and ranking use recorded
        activity.
      </p>
      {!id && <p className="text-sm font-bold">Save this {kind} to enable historical imports.</p>}
      {id && query.isPending && <p role="status">Loading recorded totals…</p>}
      {id && (query.isError || query.data?.authorized === false) && (
        <p role="alert">Engagement records are unavailable.</p>
      )}
      {data && (
        <>
          <p className="text-sm font-bold">
            Recorded views {views ?? 0}
            {kind === "product" && (
              <>
                {" "}
                · Up {product?.upvotes ?? 0} · Down {product?.downvotes ?? 0}
              </>
            )}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Metric
              <select
                className={field}
                value={metric}
                disabled={!!previous}
                onChange={(event) => setMetric(event.target.value as Metric)}
              >
                {(kind === "product" ? metrics : ["views"]).map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            <label>
              Historical total
              <input
                className={field}
                type="number"
                min="0"
                max="2147483647"
                step="1"
                value={total}
                onChange={(event) => setTotal(event.target.value)}
              />
            </label>
            <label>
              From
              <input
                className={field}
                type="date"
                value={start}
                max={end || day()}
                disabled={!!previous}
                onChange={(event) => setStart(event.target.value)}
              />
            </label>
            <label>
              Through
              <input
                className={field}
                type="date"
                value={end}
                min={start}
                max={day()}
                disabled={!!previous}
                onChange={(event) => setEnd(event.target.value)}
              />
            </label>
            <label>
              Source or evidence
              <input
                className={field}
                maxLength={600}
                value={source}
                onChange={(event) => setSource(event.target.value)}
              />
            </label>
            <label>
              Reason
              <input
                className={field}
                maxLength={600}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
          </div>
          <p className="text-sm" aria-live="polite">
            Private period total after save · {valid ? number.toLocaleString() : "—"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="brutalYellow"
              disabled={!valid || busy}
              onClick={() => void save()}
            >
              {previous ? "Save correction" : "Record historical total"}
            </Button>
            {previous && (
              <Button type="button" variant="outline" onClick={clear}>
                Cancel correction
              </Button>
            )}
          </div>
          {history.length > 0 && (
            <details>
              <summary className="cursor-pointer py-2 font-bold">Audit history</summary>
              <ul className="divide-y divide-ink/20">
                {history.map((entry) => (
                  <li key={entry.id} className="space-y-1 break-words py-2 text-sm">
                    <p>
                      <strong>
                        {entry.metric} · {entry.total.toLocaleString()}
                      </strong>{" "}
                      · {entry.window_start} to {entry.window_end}
                    </p>
                    <p>
                      {entry.reason} · {entry.evidence}
                    </p>
                    <p>
                      Recorded {new Date(entry.created_at).toLocaleString()} by {entry.created_by}
                    </p>
                    {entry.supersedes_id && (
                      <p>
                        Previous total ·{" "}
                        {history.find((row) => row.id === entry.supersedes_id)?.total ??
                          "See engagement records"}
                      </p>
                    )}
                    {!superseded.has(entry.id) && metrics.includes(entry.metric as Metric) && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setPrevious(entry.id);
                          setMetric(entry.metric as Metric);
                          setStart(entry.window_start);
                          setEnd(entry.window_end);
                          setTotal(String(entry.total));
                          setSource("");
                          setReason("");
                        }}
                      >
                        Correct entry
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </fieldset>
  );
}
