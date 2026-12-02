export const reactions = {
  like: ["👍", "Like", "from-brand-cyan to-white"],
  love: ["💖", "Love", "from-brand-pink to-white"],
  laugh: ["😂", "Laugh", "from-brand-yellow to-white"],
  wow: ["🤯", "Wow", "from-brand-orange to-white"],
  want: ["✨", "Want", "from-brand-lime to-white"],
  pass: ["✋", "Pass", "from-brand-cyan to-white"],
} as const;

export type Reaction = keyof typeof reactions;

export function ReactionSticker({ reaction }: { reaction: Reaction }) {
  const [emoji, , color] = reactions[reaction];
  return (
    <span
      aria-hidden="true"
      className={`grid size-7 shrink-0 place-items-center rounded-full bg-linear-to-br ${color} text-base shadow-sm`}
    >
      {emoji}
    </span>
  );
}

export function ReactionBar({
  options,
  value,
  counts,
  onChange,
}: {
  options: readonly Reaction[];
  value?: string | undefined;
  counts: Record<string, number>;
  onChange?: ((reaction: Reaction) => void) | undefined;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((reaction) => {
        const content = (
          <>
            <ReactionSticker reaction={reaction} />
            <span>
              {reactions[reaction][1]}
              {counts[reaction] ? ` ${counts[reaction]}` : ""}
            </span>
          </>
        );
        const classes =
          "inline-flex min-h-9 items-center gap-1 rounded-full border border-ink/20 bg-white py-0.5 pl-0.5 pr-2 text-xs font-bold";
        return onChange ? (
          <button
            type="button"
            key={reaction}
            aria-pressed={value === reaction}
            className={classes + (value === reaction ? " ring-2 ring-ink" : "")}
            onClick={() => onChange(reaction)}
          >
            {content}
          </button>
        ) : counts[reaction] ? (
          <span key={reaction} className={classes}>
            {content}
          </span>
        ) : null;
      })}
    </div>
  );
}
