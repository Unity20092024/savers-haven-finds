import { Flame, Gift, Heart, Star, TrendingUp, Zap } from "lucide-react";
import type { SectionDesign } from "@/lib/editorial";

export function ImageSticker({
  kind,
  side,
  size,
}: {
  kind: SectionDesign["cornerSticker"] | undefined;
  side?: SectionDesign["artPosition"] | undefined;
  size?: number | undefined;
}) {
  if (!kind) return null;
  const icons = {
    trending: TrendingUp,
    fire: Flame,
    heart: Heart,
    bolt: Zap,
    gift: Gift,
    "editors-pick": Star,
  };
  const emojis = { wow: "😮", laugh: "😂", clap: "👏", "heart-eyes": "😍", shocked: "😲" };
  const Icon = icons[kind as keyof typeof icons];
  return (
    <span
      aria-hidden="true"
      data-sticker={kind}
      style={size ? { width: `min(${size}px, 32%)` } : undefined}
      className={`image-sticker image-sticker-${kind} image-sticker-${side ?? "right"}`}
    >
      {Icon ? (
        <Icon
          strokeWidth={3}
          className="size-[57%]"
          fill={kind === "trending" ? "none" : "currentColor"}
        />
      ) : (
        <span className="text-[1.3em]">{emojis[kind as keyof typeof emojis]}</span>
      )}
    </span>
  );
}
