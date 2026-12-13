import { ImageSticker } from "@/components/storefront/ImageSticker";
import type { CardAppearance } from "@/lib/card-appearance";
import { resolveProductImage } from "@/lib/product-images";

export function MatchupPhoto({
  image,
  appearance,
}: {
  image?: string | undefined;
  appearance?: CardAppearance | undefined;
}) {
  return (
    <div className="matchup-photo photo-sticker-anchor">
      {image ? (
        <img
          src={resolveProductImage(image)}
          alt=""
          width={320}
          height={320}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span className="matchup-photo-placeholder">Image unavailable</span>
      )}
      {image && (
        <ImageSticker
          kind={appearance?.sticker}
          side={appearance?.stickerSide}
          size={appearance?.stickerSize}
        />
      )}
    </div>
  );
}
