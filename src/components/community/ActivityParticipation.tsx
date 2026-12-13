import { MatchupPhoto } from "./MatchupPhoto";
import { resolveProductImage } from "@/lib/product-images";
import { MatchupBoard, matchupCaption, matchupTile } from "./MatchupBoard";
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
  open = false,
  separator,
}: {
  activity: Tables<"community_activities">;
  votes: number[];
  interactive?: boolean;
  open?: boolean;
  separator?: "VS" | "OR";
}) {
  const total = votes.reduce((sum, count) => sum + count, 0);
  const Tag = interactive ? "label" : "div";
  const choice = (index: number) => {
    const image = activity.option_images?.[index];
    const count = votes[index] ?? 0;
    return (
      <Tag
        className={`${matchupTile} flex flex-col ${interactive ? "cursor-pointer has-checked:border-[#c6ff00] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink" : ""}`}
      >
        {open ? (
          <MatchupPhoto
            image={image}
            appearance={index === 0 ? { sticker: "trending", stickerSide: "left" } : undefined}
          />
        ) : (
          image && (
            <img
              alt=""
              src={resolveProductImage(image)}
              referrerPolicy="no-referrer"
              className="aspect-square w-full min-w-0 rounded-md object-contain"
              loading="lazy"
              width={256}
              height={256}
            />
          )
        )}
        <span className={matchupCaption + " mt-auto"}>
          {interactive && (
            <input className="shrink-0" name="choice" type="radio" value={index + 1} required />
          )}
          {activity.options[index]}
        </span>
        <span className="p-1 text-xs sm:text-sm">
          {count} {count === 1 ? "vote" : "votes"}
          {total > 0 ? ` · ${Math.round((count / total) * 100)}%` : ""}
        </span>
      </Tag>
    );
  };
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="font-bold">{interactive ? "Choose one" : "Vote results"}</legend>
      <MatchupBoard
        open={open}
        separator={separator ?? (activity.poll_format === "versus" ? "VS" : "OR")}
      >
        {choice(0)}
        {choice(1)}
      </MatchupBoard>
    </fieldset>
  );
}
