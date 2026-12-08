import { z } from "zod";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { useMemberId } from "@/lib/community";
import {
  createCommunityActivity,
  loadCommunityStaff,
  reviewCommunityEntry,
  setCommunityPublished,
} from "@/lib/community-activities.functions";

export const Route = createFileRoute("/_authenticated/community-admin")({
  validateSearch: z.object({
    kind: z.enum(["poll", "quiz", "challenge", "discussion"]).optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: "Community activities — Savers Haven" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CommunityAdmin,
});
const field = "mt-1 block w-full rounded border border-ink bg-paper p-2";
const kinds = ["poll", "quiz", "challenge", "discussion"] as const;

function CommunityAdmin() {
  const { user } = Route.useRouteContext();
  const member = useMemberId();
  const query = useQuery({
    queryKey: ["community-staff", user.id],
    enabled: member === user.id,
    queryFn: () => loadCommunityStaff(),
  });
  const data = member === user.id ? query.data : undefined;
  const search = Route.useSearch();
  const [kind, setKind] = useState<(typeof kinds)[number]>(search.kind ?? "poll");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function action(operation: () => Promise<unknown>, success: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
      await query.refetch();
      setMessage(success);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the change.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <StorefrontPage title="Community activities">
      <Link to="/moderation" className="font-bold underline">
        Product moderation
      </Link>
      {query.isPending && <p role="status">Loading review desk…</p>}
      {query.isError && <p role="alert">Community review is unavailable in this environment.</p>}
      {data?.authorized === false && <p role="alert">Moderator access required.</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {data?.authorized && (
        <>
          {data.admin && (
            <section className="space-y-3 rounded-lg border-2 border-ink bg-paper p-4">
              <h2 className="font-display text-lg">New activity draft</h2>
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const formElement = event.currentTarget;
                  const form = new FormData(formElement);
                  const rawDate = String(form.get("close") ?? "");
                  const date = rawDate ? new Date(rawDate).toISOString() : undefined;
                  const options =
                    kind === "poll" || kind === "quiz"
                      ? String(form.get("options") ?? "")
                          .split("\n")
                          .map((line) => line.trim())
                          .filter(Boolean)
                      : [];
                  void action(async () => {
                    await createCommunityActivity({
                      data: {
                        kind,
                        title: String(form.get("title")),
                        prompt: String(form.get("prompt")),
                        options,
                        ...(kind === "quiz" ? { correct: Number(form.get("correct")) } : {}),
                        ...(date ? { closesAt: date } : {}),
                      },
                    });
                    formElement.reset();
                  }, "Draft saved.");
                }}
              >
                <label className="block">
                  Activity type
                  <select
                    className={field}
                    value={kind}
                    onChange={(e) =>
                      setKind(kinds.find((value) => value === e.target.value) ?? "poll")
                    }
                  >
                    {kinds.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  Activity title
                  <input name="title" className={field} minLength={3} maxLength={100} required />
                </label>
                <label className="block">
                  Prompt
                  <textarea
                    name="prompt"
                    className={field}
                    minLength={4}
                    maxLength={1200}
                    required
                  />
                </label>
                {(kind === "poll" || kind === "quiz") && (
                  <label className="block">
                    Options, one per line
                    <textarea name="options" className={field} rows={4} maxLength={730} required />
                  </label>
                )}
                {kind === "quiz" && (
                  <label className="block">
                    Number of the correct option
                    <input
                      name="correct"
                      type="number"
                      className={field}
                      min={1}
                      max={6}
                      required
                    />
                  </label>
                )}
                <label className="block">
                  Closing time (optional, local time)
                  <input name="close" type="datetime-local" className={field} />
                </label>
                <Button type="submit" variant="brutalBlack" disabled={busy}>
                  Save draft
                </Button>
              </form>
            </section>
          )}
          <section className="space-y-3">
            <h2 className="font-display text-lg">Activities</h2>
            {!data.activities.length && <p>No activity drafts yet.</p>}
            <ul className="space-y-2">
              {data.activities.map((activity) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-3 rounded border border-ink/30 bg-paper p-3"
                  key={activity.id}
                >
                  <span className="min-w-0 wrap-anywhere">
                    <strong>{activity.title}</strong> · {activity.kind} ·{" "}
                    {activity.published ? "Published" : "Draft"}
                  </span>
                  {data.admin && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          () =>
                            setCommunityPublished({
                              data: { id: activity.id, published: !activity.published },
                            }),
                          activity.published ? "Activity unpublished." : "Activity published.",
                        )
                      }
                    >
                      {activity.published ? "Unpublish" : "Publish"}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <section className="space-y-3">
            <h2 className="font-display text-lg">Responses awaiting moderation</h2>
            {!data.pending.length && <p>No pending responses.</p>}
            <ul className="space-y-2">
              {data.pending.map((entry) => (
                <li className="space-y-2 rounded border border-ink/30 bg-paper p-3" key={entry.id}>
                  <strong>
                    {data.activities.find((activity) => activity.id === entry.activity_id)?.title ??
                      "Community activity"}
                  </strong>
                  <p className="whitespace-pre-wrap wrap-anywhere">{entry.response}</p>
                  <div className="flex flex-wrap gap-2">
                    {[true, false].map((approve) => (
                      <Button
                        key={String(approve)}
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          void action(
                            () => reviewCommunityEntry({ data: { id: entry.id, approve } }),
                            approve ? "Response approved." : "Response rejected.",
                          )
                        }
                      >
                        {approve ? "Approve" : "Reject"}
                      </Button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </StorefrontPage>
  );
}
