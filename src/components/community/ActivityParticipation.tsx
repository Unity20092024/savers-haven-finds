import { useState, type ReactNode } from "react";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { enterCommunityActivity } from "@/lib/community-activities.functions";
import { activityStatusLabels } from "@/lib/community-matchups";

export function ActivityEntry({
  id,
  options,
  kind,
  onDone,
  choices,
}: {
  id: string;
  options: string[];
  kind: string;
  onDone: () => Promise<void>;
  choices?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  if (result)
    return (
      <p role="status" className="font-bold">
        {activityStatusLabels[result] ?? result}
      </p>
    );
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        const form = new FormData(event.currentTarget);
        try {
          setResult(
            await enterCommunityActivity({
              data: {
                activityId: id,
                ...(options.length
                  ? { choice: Number(form.get("choice")) }
                  : { response: String(form.get("response") ?? "") }),
              },
            }),
          );
          await onDone();
        } catch (e) {
          setError(e instanceof Error ? e.message : "Could not submit.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {choices ??
        (options.length ? (
          <fieldset className="space-y-2">
            <legend className="font-bold">Choose one</legend>
            {options.map((option, index) => (
              <label key={option} className="flex items-center gap-2">
                <input type="radio" name="choice" value={index + 1} required />
                {option}
              </label>
            ))}
          </fieldset>
        ) : (
          <label className="block font-bold">
            {kind === "discussion" ? "Share a reply" : "Describe your entry"}
            <textarea
              name="response"
              required
              minLength={3}
              maxLength={1000}
              rows={3}
              className="mt-1 block w-full rounded border border-ink bg-white p-2"
            />
            <span className="block text-sm font-normal">
              {kind === "discussion"
                ? "Staff review replies before they appear publicly."
                : "Only you and the review team can see your entry."}
            </span>
          </label>
        ))}
      <Button type="submit" variant="brutalBlack" disabled={busy}>
        {kind === "poll" ? "Record vote" : "Submit response"}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function MatchupChoices({
  activity,
  votes,
  interactive = false,
}: {
  activity: Tables<"community_activities">;
  votes: number[];
  interactive?: boolean;
}) {
  const total = votes.reduce((sum, count) => sum + count, 0);
  const Tag = interactive ? "label" : "div";
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="font-bold">{interactive ? "Choose one" : "Vote results"}</legend>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2">
        {activity.options.map((option, index) => {
          const image = activity.option_images?.[index];
          const count = votes[index] ?? 0;
          return (
            <div key={option} className="contents">
              {index === 1 && (
                <span aria-hidden className="self-center font-display text-sm sm:text-lg">
                  {activity.poll_format === "versus" ? "VS" : "OR"}
                </span>
              )}
              <Tag
                className={`flex min-w-0 flex-col gap-2 border-2 border-ink p-2 text-ink sm:p-3 ${index === 0 ? "bg-brand-cyan" : "bg-brand-pink"} ${interactive ? "cursor-pointer has-checked:bg-brand-yellow" : ""}`}
              >
                {image && (
                  <img
                    alt=""
                    src={image}
                    referrerPolicy="no-referrer"
                    className="aspect-square w-full border border-ink object-cover"
                    loading="lazy"
                    width={256}
                    height={256}
                  />
                )}
                <span className="mt-auto flex min-h-11 items-center gap-1 break-words font-bold wrap-anywhere">
                  {interactive && (
                    <input
                      className="shrink-0"
                      name="choice"
                      type="radio"
                      value={index + 1}
                      required
                    />
                  )}
                  {option}
                </span>
                <span className="block text-sm">
                  {count} {count === 1 ? "vote" : "votes"}
                  {total > 0 ? ` · ${Math.round((count / total) * 100)}%` : ""}
                </span>
              </Tag>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
