import { ThumbsDown, ThumbsUp } from "lucide-react";
import { getWinningVote } from "@/lib/deals-logic";
import { cn } from "@/lib/utils";

interface VoteStripProps {
  thumbsUp: number;
  thumbsDown: number;
  userVote: "up" | "down" | null;
  isPending?: boolean;
  onVote: (voteType: "up" | "down") => void;
  compact?: boolean;
}

export function VoteStrip({
  thumbsUp,
  thumbsDown,
  userVote,
  isPending = false,
  onVote,
  compact = false,
}: VoteStripProps) {
  const winner = getWinningVote(thumbsUp, thumbsDown);

  return (
    <div
      className="grid grid-cols-2 gap-2"
      onClick={(e) => e.stopPropagation()}
      role="group"
      aria-label="Product rating votes"
    >
      <button
        type="button"
        disabled={isPending}
        aria-pressed={userVote === "up"}
        aria-description={winner === "up" ? "Leading vote" : undefined}
        data-vote="up"
        onClick={(e) => {
          e.stopPropagation();
          onVote("up");
        }}
        className={cn(
          "flex flex-col items-center justify-center brutal-border cursor-pointer transition-transform active:translate-y-0.5 disabled:opacity-60",
          compact ? "py-1.5 px-2" : "py-2 px-3",
          winner === "up"
            ? "bg-brand-lime text-ink brutal-shadow-sm"
            : "bg-paper text-ink hover:bg-brand-lime/50",
          userVote === "up" && "ring-2 ring-ink ring-offset-1",
        )}
      >
        <span className="sr-only">Thumbs up, </span>
        <span className="font-mono text-base font-bold leading-none tabular-nums">{thumbsUp}</span>
        <span className="sr-only"> votes</span>
        <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide">
          <ThumbsUp aria-hidden className={cn("h-4 w-4", userVote === "up" && "fill-current")} />
        </span>
      </button>

      <button
        type="button"
        disabled={isPending}
        aria-pressed={userVote === "down"}
        aria-description={winner === "down" ? "Leading vote" : undefined}
        data-vote="down"
        onClick={(e) => {
          e.stopPropagation();
          onVote("down");
        }}
        className={cn(
          "flex flex-col items-center justify-center brutal-border cursor-pointer transition-transform active:translate-y-0.5 disabled:opacity-60",
          compact ? "py-1.5 px-2" : "py-2 px-3",
          winner === "down"
            ? "bg-brand-pink text-ink brutal-shadow-sm"
            : "bg-paper text-ink hover:bg-brand-pink/35",
          userVote === "down" && "ring-2 ring-ink ring-offset-1",
        )}
      >
        <span className="sr-only">Thumbs down, </span>
        <span className="font-mono text-base font-bold leading-none tabular-nums">
          {thumbsDown}
        </span>
        <span className="sr-only"> votes</span>
        <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide">
          <ThumbsDown
            aria-hidden
            className={cn("h-4 w-4", userVote === "down" && "fill-current")}
          />
        </span>
      </button>
    </div>
  );
}
