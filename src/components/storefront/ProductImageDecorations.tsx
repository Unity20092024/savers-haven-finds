import { ImageSticker } from "./ImageSticker";
import { readableColor } from "@/lib/articles";
import type { CardAppearance } from "@/lib/card-appearance";
import type { SectionDesign } from "@/lib/editorial";

export function ProductImageDecorations({
  appearance,
  section,
  topic,
}: {
  appearance?: CardAppearance | undefined;
  section?: SectionDesign | undefined;
  topic?: string | undefined;
}) {
  const text = appearance?.badgeText ?? topic;
  const visible = appearance?.badgeVisible ?? section?.topicBadges;
  const background = appearance?.badgeBackground ?? "#c1ff2d";
  return (
    <>
      <ImageSticker
        kind={appearance?.sticker ?? section?.cornerSticker ?? ""}
        side={appearance?.stickerSide ?? section?.artPosition ?? "right"}
        size={appearance?.stickerSize ?? section?.cornerSize}
      />
      {visible && text && (
        <span
          className={`editorial-topic ${appearance?.badgeSide === "right" ? "article-topic-right" : ""}`}
          data-badge-style={appearance?.badgeStyle ?? "angled"}
          style={{ background, color: readableColor(background, appearance?.badgeForeground) }}
        >
          {text}
        </span>
      )}
    </>
  );
}
