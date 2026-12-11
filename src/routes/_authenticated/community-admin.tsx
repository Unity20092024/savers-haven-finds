import { ManagementFilters } from "@/components/admin/ManagementFilters";
import { ManagementPagination } from "@/components/admin/ManagementPagination";
import { initialAdminPage } from "@/lib/admin-pagination";
import { z } from "zod";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { TriviaQuestionsEditor } from "@/components/admin/TriviaQuestionsEditor";
import { blankTriviaQuestion, triviaDraft, triviaQuestions } from "@/lib/community-trivia";
import { Button } from "@/components/ui/button";
import { StorefrontPage } from "@/components/storefront/Discovery";
import {
  activityKinds,
  activityLabels,
  matchupFormats,
  voteReactions,
} from "@/lib/community-matchups";
import { useMemberId } from "@/lib/community";
import {
  createCommunityActivity,
  loadCommunityStaff,
  loadTriviaDraftKeys,
  reviewCommunityEntry,
  setCommunityPublished,
} from "@/lib/community-activities.functions";

export const Route = createFileRoute("/_authenticated/community-admin")({
  validateSearch: z.object({
    kind: z.enum(activityKinds).optional().catch(undefined),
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

function CommunityAdmin() {
  const { user } = Route.useRouteContext();
  const member = useMemberId();
  const [page, setPage] = useState(initialAdminPage);
  const query = useQuery({
    queryKey: ["community-staff", user.id, page],
    placeholderData: (previous) => previous,
    enabled: member === user.id,
    queryFn: () => loadCommunityStaff({ data: page }),
  });
  const data = member === user.id ? query.data : undefined;
  const search = Route.useSearch();
  const [kind, setKind] = useState<(typeof activityKinds)[number]>(search.kind ?? "poll");
  const [editingId, setEditingId] = useState<string>();
  const draftHeading = useRef<HTMLHeadingElement>(null);
  const editing = data?.authorized ? data.activities.find(({ id }) => id === editingId) : undefined;
  const isMatchup = kind === "versus" || kind === "love-hate";
  const [questions, setQuestions] = useState(() => [blankTriviaQuestion(), blankTriviaQuestion()]);
  const isTrivia = kind === "trivia";
  const waitingForMigration =
    data?.authorized && ((isMatchup && !data.matchups) || (isTrivia && !data.trivia));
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
              <h2 ref={draftHeading} tabIndex={-1} className="font-display text-lg">
                {editing ? "Edit activity draft" : "New activity draft"}
              </h2>
              {waitingForMigration && (
                <p role="status">
                  {isTrivia
                    ? "This environment needs the multi-question trivia migration."
                    : "This environment needs the community poll formats migration to save matchups."}
                </p>
              )}
              {editing && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setQuestions([blankTriviaQuestion(), blankTriviaQuestion()]);
                    setEditingId(undefined);
                  }}
                >
                  Cancel edit
                </Button>
              )}
              <form
                key={editingId ?? "new"}
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const formElement = event.currentTarget;
                  const form = new FormData(formElement);
                  const rawDate = String(form.get("close") ?? "");
                  const date = rawDate ? new Date(rawDate).toISOString() : undefined;
                  const options =
                    kind === "versus"
                      ? [String(form.get("choice-0") ?? ""), String(form.get("choice-1") ?? "")]
                      : kind === "love-hate"
                        ? [...voteReactions]
                        : kind === "poll" || kind === "quiz"
                          ? String(form.get("options") ?? "")
                              .split("\n")
                              .map((line) => line.trim())
                              .filter(Boolean)
                          : [];
                  void action(async () => {
                    const parsed = isTrivia ? triviaDraft.safeParse(questions) : undefined;
                    if (parsed && !parsed.success) {
                      const issue = parsed.error.issues[0];
                      const question = issue?.path[0];
                      throw new Error(
                        issue && typeof question === "number"
                          ? `Check question ${question + 1}. ${issue.message}`
                          : "Check the number of questions.",
                      );
                    }
                    await createCommunityActivity({
                      data: {
                        kind,
                        ...(editing ? { id: editing.id } : {}),
                        ...(isMatchup
                          ? {
                              images: [
                                String(form.get("image-0") ?? ""),
                                String(form.get("image-1") ?? ""),
                              ] as [string, string],
                            }
                          : {}),
                        title: String(form.get("title")),
                        prompt: String(form.get("prompt")),
                        options,
                        ...(parsed?.success ? { questions: parsed.data } : {}),
                        ...(kind === "quiz" ? { correct: Number(form.get("correct")) } : {}),
                        ...(date ? { closesAt: date } : {}),
                      },
                    });
                    formElement.reset();
                    if (isTrivia) setQuestions([blankTriviaQuestion(), blankTriviaQuestion()]);
                    setEditingId(undefined);
                  }, "Draft saved.");
                }}
              >
                <label className="block">
                  Activity type
                  <select
                    className={field}
                    value={kind}
                    disabled={!!editing}
                    onChange={(e) =>
                      setKind(activityKinds.find((value) => value === e.target.value) ?? "poll")
                    }
                  >
                    {activityKinds.map((value) => (
                      <option key={value} value={value}>
                        {activityLabels[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  Activity title
                  <input
                    name="title"
                    defaultValue={editing?.title}
                    className={field}
                    minLength={3}
                    maxLength={100}
                    required
                  />
                </label>
                <label className="block">
                  Prompt
                  <textarea
                    name="prompt"
                    defaultValue={editing?.prompt}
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
                {isMatchup && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[0, 1].map((index) => (
                      <fieldset className="min-w-0 space-y-2 border border-ink p-3" key={index}>
                        <legend className="px-1 font-bold">
                          {kind === "love-hate" ? voteReactions[index] : `Choice ${index + 1}`}
                        </legend>
                        {kind === "versus" && (
                          <label className="block">
                            Choice label
                            <input
                              name={`choice-${index}`}
                              defaultValue={editing?.options[index]}
                              className={field}
                              maxLength={120}
                              required
                            />
                          </label>
                        )}
                        <label className="block">
                          HTTPS image URL (optional)
                          <input
                            name={`image-${index}`}
                            defaultValue={editing?.option_images?.[index]}
                            type="url"
                            className={field}
                            maxLength={1200}
                          />
                        </label>
                      </fieldset>
                    ))}
                  </div>
                )}
                {isTrivia && (
                  <TriviaQuestionsEditor questions={questions} onChange={setQuestions} />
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
                  <input
                    name="close"
                    type="datetime-local"
                    className={field}
                    defaultValue={
                      editing?.closes_at ? localDateInput(editing.closes_at) : undefined
                    }
                  />
                </label>
                <Button
                  type="submit"
                  variant="brutalBlack"
                  disabled={busy || !!waitingForMigration}
                >
                  Save draft
                </Button>
              </form>
            </section>
          )}
          <section className="space-y-3">
            <h2 className="font-display text-lg">Activities</h2>
            {!editingId && (
              <>
                <ManagementFilters label="Search activity title" value={page} onChange={setPage} />
                {!query.isPlaceholderData && (
                  <ManagementPagination
                    page={page.page}
                    size={page.size}
                    total={data.activityTotal}
                    onPage={(next) => setPage({ ...page, page: next })}
                  />
                )}
              </>
            )}
            {!data.activities.length && <p>No activities match this search.</p>}
            <ul className="space-y-2">
              {data.activities.map((activity) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-3 rounded border border-ink/30 bg-paper p-3"
                  key={activity.id}
                >
                  <span className="min-w-0 wrap-anywhere">
                    <strong>{activity.title}</strong> ·{" "}
                    {activityLabels[
                      activity.trivia_questions ? "trivia" : (activity.poll_format ?? activity.kind)
                    ] ?? activity.kind}{" "}
                    · {activity.published ? "Published" : "Draft"}
                  </span>
                  {data.admin && (
                    <div className="flex flex-wrap gap-2">
                      {data.matchups &&
                        !activity.published &&
                        matchupFormats.some((format) => format === activity.poll_format) && (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={() => {
                              setKind(activity.poll_format === "versus" ? "versus" : "love-hate");
                              setEditingId(activity.id);
                              requestAnimationFrame(() => draftHeading.current?.focus());
                            }}
                          >
                            Edit draft
                          </Button>
                        )}
                      {data.trivia && !activity.published && !!activity.trivia_questions && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            void action(async () => {
                              const savedQuestions = triviaQuestions.parse(
                                activity.trivia_questions,
                              );
                              const keys = await loadTriviaDraftKeys({ data: activity.id });
                              if (keys.length !== savedQuestions.length)
                                throw new Error("Trivia draft is incomplete.");
                              setQuestions(
                                savedQuestions.map((question, index) => ({
                                  ...question,
                                  ...keys[index]!,
                                })),
                              );
                              setKind("trivia");
                              setEditingId(activity.id);
                              requestAnimationFrame(() => draftHeading.current?.focus());
                            }, "Trivia draft opened.")
                          }
                        >
                          Edit trivia draft
                        </Button>
                      )}
                      {activity.published && (
                        <Link
                          to="/community"
                          search={{ activity: activity.id }}
                          className="inline-flex min-h-11 items-center font-bold underline"
                        >
                          View public activity
                        </Link>
                      )}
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
                    </div>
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

function localDateInput(value: string) {
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
