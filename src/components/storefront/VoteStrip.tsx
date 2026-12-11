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
      className={cn("grid grid-cols-2 gap-2", compact && "w-fit max-w-full")}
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
          "flex items-center justify-center brutal-border cursor-pointer transition-transform active:translate-y-0.5 disabled:opacity-60",
          compact ? "min-h-11 min-w-11 gap-1 px-1.5 py-1" : "flex-col py-2 px-3",
          winner === "up"
            ? "bg-brand-lime text-ink brutal-shadow-sm"
            : "bg-paper text-ink hover:bg-brand-lime/50",
          userVote === "up" && "ring-2 ring-ink ring-offset-1",
        )}
      >
        <span className="sr-only">Thumbs up, </span>
        <span
          className={cn(
            "font-mono font-bold leading-none tabular-nums",
            compact ? "text-sm" : "text-base",
          )}
        >
          {thumbsUp}
        </span>
        <span className="sr-only"> votes</span>
        <span
          className={cn(
            "inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide",
            compact ? "order-first" : "mt-1",
          )}
        >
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
          "flex items-center justify-center brutal-border cursor-pointer transition-transform active:translate-y-0.5 disabled:opacity-60",
          compact ? "min-h-11 min-w-11 gap-1 px-1.5 py-1" : "flex-col py-2 px-3",
          winner === "down"
            ? "bg-brand-pink text-ink brutal-shadow-sm"
            : "bg-paper text-ink hover:bg-brand-pink/35",
          userVote === "down" && "ring-2 ring-ink ring-offset-1",
        )}
      >
        <span className="sr-only">Thumbs down, </span>
        <span
          className={cn(
            "font-mono font-bold leading-none tabular-nums",
            compact ? "text-sm" : "text-base",
          )}
        >
          {thumbsDown}
        </span>
        <span className="sr-only"> votes</span>
        <span
          className={cn(
            "inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide",
            compact ? "order-first" : "mt-1",
          )}
        >
          <ThumbsDown
            aria-hidden
            className={cn("h-4 w-4", userVote === "down" && "fill-current")}
          />
        </span>
      </button>
    </div>
  );
}
