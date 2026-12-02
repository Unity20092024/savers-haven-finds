import { Flame, Heart, TrendingUp } from "lucide-react";
import type { SectionDesign } from "@/lib/editorial";

export function ImageSticker({
  kind,
  side,
  size,
}: {
  kind: SectionDesign["cornerSticker"];
  side: SectionDesign["artPosition"];
  size?: number | undefined;
}) {
  if (!kind) return null;
  const Icon = kind === "trending" ? TrendingUp : kind === "fire" ? Flame : Heart;
  return (
    <span
      aria-hidden="true"
      data-sticker={kind}
      style={size ? { width: `min(${size}px, 32%)` } : undefined}
      className={`image-sticker image-sticker-${kind} image-sticker-${side}`}
    >
      <Icon
        strokeWidth={3}
        className="size-[57%]"
        fill={kind === "trending" ? "none" : "currentColor"}
      />
    </span>
  );
}
