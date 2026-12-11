import { ImageSticker } from "@/components/storefront/ImageSticker";
import { stickerOptions, type CardAppearance } from "@/lib/card-appearance";

export function StickerThumbnails<Kind extends keyof typeof stickerOptions>({
  value,
  options,
  onChange,
}: {
  value?: CardAppearance["sticker"];
  options: readonly Kind[];
  onChange: (value: Kind) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Sticker thumbnails">
      {options.map((kind) => (
        <button
          key={kind}
          type="button"
          className="sticker-thumbnail grid size-12 place-items-center rounded-lg border border-ink/30 bg-paper aria-pressed:ring-2 aria-pressed:ring-ink"
          aria-label={stickerOptions[kind]}
          aria-pressed={value === kind}
          title={stickerOptions[kind]}
          onClick={() => onChange(kind)}
        >
          <ImageSticker kind={kind} side="right" />
        </button>
      ))}
    </div>
  );
}

export function ColorSwatches({
  label,
  colors,
  value,
  onChange,
}: {
  label: string;
  colors: readonly (readonly [string, string])[];
  value?: string | undefined;
  onChange: (color: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {colors.map(([name, color]) => (
        <button
          key={color}
          type="button"
          className="size-9 rounded-md border-2 border-ink/40 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-1"
          style={{ backgroundColor: color }}
          title={name}
          aria-label={name}
          aria-pressed={value?.toLowerCase() === color.toLowerCase()}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}
