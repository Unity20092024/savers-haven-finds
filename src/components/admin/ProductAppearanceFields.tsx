import { ColorSwatches, StickerThumbnails } from "./AppearanceOptions";
import {
  badgeStyles,
  cardStickers,
  stickerOptions,
  type CardAppearance,
} from "@/lib/card-appearance";

const input = "mt-1 block w-full min-w-0 rounded border border-ink/40 bg-paper p-2";
const badgeColors = [
  ["Lime", "#c1ff2d"],
  ["Yellow", "#ffd80a"],
  ["Pink", "#f8a8ce"],
  ["Blue", "#213881"],
  ["Stone", "#19181e"],
  ["White", "#fffdf8"],
] as const;

export function ProductAppearanceFields({
  value,
  onChange,
}: {
  value: CardAppearance;
  onChange: (next: CardAppearance) => void;
}) {
  function patch<K extends keyof CardAppearance>(key: K, next: CardAppearance[K]) {
    const values = { ...value };
    if (next === undefined) delete values[key];
    else values[key] = next;
    onChange(values);
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label>
        Image sticker
        <select
          className={input}
          value={value.sticker ?? "inherit"}
          onChange={(e) =>
            patch(
              "sticker",
              cardStickers.find((s) => s === e.target.value),
            )
          }
        >
          <option value="inherit">Inherit</option>
          <option value="">None</option>
          {Object.entries(stickerOptions).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-2">
        <StickerThumbnails
          value={value.sticker}
          options={Object.keys(stickerOptions) as (keyof typeof stickerOptions)[]}
          onChange={(kind) => patch("sticker", kind)}
        />
      </div>
      <label>
        Sticker side
        <select
          className={input}
          value={value.stickerSide ?? ""}
          onChange={(e) =>
            patch(
              "stickerSide",
              e.target.value === "left" ? "left" : e.target.value === "right" ? "right" : undefined,
            )
          }
        >
          <option value="">Inherit</option>
          <option value="left">Top left</option>
          <option value="right">Top right</option>
        </select>
      </label>
      <label>
        Sticker size
        <input
          type="number"
          min={24}
          max={96}
          placeholder="Inherit"
          className={input}
          value={value.stickerSize ?? ""}
          onChange={(e) =>
            patch("stickerSize", e.target.value ? e.target.valueAsNumber : undefined)
          }
        />
      </label>
      <label>
        Topic badge visibility
        <select
          className={input}
          value={value.badgeVisible === undefined ? "inherit" : String(value.badgeVisible)}
          onChange={(e) =>
            patch(
              "badgeVisible",
              e.target.value === "inherit" ? undefined : e.target.value === "true",
            )
          }
        >
          <option value="inherit">Inherit</option>
          <option value="true">Show</option>
          <option value="false">Hide</option>
        </select>
      </label>
      <label>
        Topic badge text
        <input
          maxLength={60}
          placeholder="Inherit category name"
          className={input}
          value={value.badgeText ?? ""}
          onChange={(e) => patch("badgeText", e.target.value || undefined)}
        />
      </label>
      <label>
        Topic badge style
        <select
          className={input}
          value={value.badgeStyle ?? ""}
          onChange={(e) =>
            patch(
              "badgeStyle",
              badgeStyles.find((s) => s === e.target.value),
            )
          }
        >
          <option value="">Inherit</option>
          {badgeStyles.map((style) => (
            <option key={style}>{style}</option>
          ))}
        </select>
      </label>
      <label>
        Topic badge side
        <select
          className={input}
          value={value.badgeSide ?? ""}
          onChange={(e) =>
            patch(
              "badgeSide",
              e.target.value === "left" ? "left" : e.target.value === "right" ? "right" : undefined,
            )
          }
        >
          <option value="">Inherit</option>
          <option value="left">Bottom left</option>
          <option value="right">Bottom right</option>
        </select>
      </label>
      {(
        [
          ["badgeBackground", "Badge background", "#c1ff2d"],
          ["badgeForeground", "Badge text color", "#19181e"],
        ] as const
      ).map(([key, label, defaultValue]) => (
        <div key={key}>
          <label>
            {label}
            <input
              type="color"
              className={input}
              value={value[key] ?? defaultValue}
              onChange={(e) => patch(key, e.target.value)}
            />
          </label>
          <ColorSwatches
            label={`${label} presets`}
            colors={badgeColors}
            value={value[key]}
            onChange={(color) => patch(key, color)}
          />
          {value[key] && (
            <button
              type="button"
              className="text-sm underline"
              onClick={() => patch(key, undefined)}
            >
              Inherit color
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        className="w-fit self-end py-2 font-bold underline"
        onClick={() => onChange({})}
      >
        Clear overrides
      </button>
    </div>
  );
}
