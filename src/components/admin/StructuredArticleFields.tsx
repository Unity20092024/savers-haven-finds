import { Button } from "@/components/ui/button";
import type { ArticleBlock } from "@/lib/articles";

const field = "mt-1 block w-full min-w-0 rounded border border-ink/40 bg-white px-2 py-2";
type Photo = { url: string; alt: string; caption: string };

function TextField({
  label,
  value,
  change,
  multiline = false,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block">
      {label}
      {multiline ? (
        <textarea
          className={field}
          value={value}
          onChange={(event) => change(event.target.value)}
        />
      ) : (
        <input className={field} value={value} onChange={(event) => change(event.target.value)} />
      )}
    </label>
  );
}
const blankPhoto = { url: "", alt: "", caption: "" };
function PhotoFields({
  photo,
  change,
  label,
}: {
  photo: Photo;
  change: (value: Photo) => void;
  label: string;
}) {
  return (
    <fieldset className="min-w-0 space-y-2 border border-ink/25 p-2">
      <legend>{label}</legend>
      <TextField label="Image URL" value={photo.url} change={(url) => change({ ...photo, url })} />
      <TextField
        label="Alternative text"
        value={photo.alt}
        change={(alt) => change({ ...photo, alt })}
      />
      <TextField
        label="Caption"
        value={photo.caption}
        change={(caption) => change({ ...photo, caption })}
      />
    </fieldset>
  );
}

export function StructuredArticleFields({
  block,
  change,
}: {
  block: ArticleBlock;
  change: (block: ArticleBlock) => void;
}) {
  if (block.kind === "paragraph") {
    const format = block.format ?? {};
    const patch = (next: typeof format) => change({ ...block, format: { ...format, ...next } });
    return (
      <fieldset className="grid min-w-0 gap-2 border border-ink/25 p-2 sm:grid-cols-2">
        <legend className="font-bold">Text formatting</legend>
        <label>
          Font
          <select
            className={field}
            value={format.font ?? "body"}
            onChange={(e) => patch({ font: e.target.value as "body" | "display" | "mono" })}
          >
            {["body", "display", "mono"].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Alignment
          <select
            className={field}
            value={format.align ?? "left"}
            onChange={(e) => patch({ align: e.target.value as "left" | "center" | "right" })}
          >
            {["left", "center", "right"].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Font size
          <input
            className={field}
            type="number"
            min="12"
            max="48"
            value={format.size ?? ""}
            onChange={(e) => patch({ size: e.target.value ? Number(e.target.value) : undefined })}
          />
        </label>
        <label>
          Spacing below
          <input
            className={field}
            type="number"
            min="0"
            max="40"
            value={format.spacing ?? ""}
            onChange={(e) =>
              patch({ spacing: e.target.value ? Number(e.target.value) : undefined })
            }
          />
        </label>
        {(["color", "background"] as const).map((key) => (
          <label key={key}>
            {key === "color" ? "Text color" : "Highlight"}
            <input
              type="color"
              className={field}
              value={format[key] ?? (key === "color" ? "#101010" : "#ffffff")}
              onChange={(e) => patch({ [key]: e.target.value })}
            />
          </label>
        ))}
        <TextField label="Link URL" value={format.link ?? ""} change={(link) => patch({ link })} />
        <div className="flex flex-wrap gap-3">
          {(["bold", "italic", "underline"] as const).map((key) => (
            <label className="flex min-h-11 items-center gap-1 capitalize" key={key}>
              <input
                type="checkbox"
                checked={format[key] ?? false}
                onChange={(e) => patch({ [key]: e.target.checked })}
              />
              {key}
            </label>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => change({ kind: "paragraph", text: block.text })}
        >
          Reset formatting
        </Button>
      </fieldset>
    );
  }
  if (block.kind === "heading")
    return (
      <label className="block">
        Heading level
        <select
          className={field}
          value={block.level ?? "2"}
          onChange={(e) =>
            change({ ...block, level: e.target.value as "2" | "3" | "4" | "5" | "6" })
          }
        >
          {["2", "3", "4", "5", "6"].map((level) => (
            <option key={level} value={level}>
              H{level}
            </option>
          ))}
        </select>
      </label>
    );
  if (block.kind === "image")
    return (
      <TextField
        label="Image caption"
        value={block.caption ?? ""}
        change={(caption) => change({ ...block, caption })}
      />
    );
  if (block.kind === "video")
    return (
      <>
        <label className="block">
          Provider
          <select
            className={field}
            value={block.provider}
            onChange={(e) =>
              change({ ...block, provider: e.target.value === "vimeo" ? "vimeo" : "youtube" })
            }
          >
            <option value="youtube">YouTube</option>
            <option value="vimeo">Vimeo</option>
          </select>
        </label>
        <TextField
          label="Video ID"
          value={block.videoId}
          change={(videoId) => change({ ...block, videoId })}
        />
        <TextField
          label="Video caption"
          value={block.caption}
          change={(caption) => change({ ...block, caption })}
        />
      </>
    );
  if (block.kind === "list")
    return (
      <>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={block.ordered}
            onChange={(e) => change({ ...block, ordered: e.target.checked })}
          />
          Numbered list
        </label>
        <TextField
          label="List items, one per line"
          multiline
          value={block.items.join("\n")}
          change={(text) => change({ ...block, items: text.split("\n") })}
        />
      </>
    );
  if (block.kind === "table")
    return (
      <TextField
        label="Table rows, separate cells with |"
        multiline
        value={block.rows.map((row) => row.join(" | ")).join("\n")}
        change={(text) =>
          change({
            ...block,
            rows: text.split("\n").map((row) => row.split("|").map((cell) => cell.trim())),
          })
        }
      />
    );
  if (block.kind === "gallery")
    return (
      <>
        {block.photos.map((photo, index) => (
          <div key={index} className="space-y-2">
            <PhotoFields
              photo={photo}
              label={`Photo ${index + 1}`}
              change={(value) =>
                change({
                  ...block,
                  photos: block.photos.map((old, i) => (i === index ? value : old)),
                })
              }
            />
            <Button
              type="button"
              variant="outline"
              disabled={block.photos.length < 2}
              onClick={() =>
                change({ ...block, photos: block.photos.filter((_, i) => i !== index) })
              }
            >
              Remove photo
            </Button>
          </div>
        ))}
        <Button
          type="button"
          disabled={block.photos.length >= 12}
          onClick={() => change({ ...block, photos: [...block.photos, blankPhoto] })}
        >
          Add gallery photo
        </Button>
      </>
    );
  if (block.kind === "comparison")
    return (
      <>
        <PhotoFields
          photo={block.before}
          label="Before photo"
          change={(before) => change({ ...block, before })}
        />
        <PhotoFields
          photo={block.after}
          label="After photo"
          change={(after) => change({ ...block, after })}
        />
      </>
    );
  if (block.kind === "flip")
    return (
      <>
        <TextField
          label="Front text"
          value={block.front}
          change={(front) => change({ ...block, front })}
        />
        <TextField
          label="Back text"
          multiline
          value={block.back}
          change={(back) => change({ ...block, back })}
        />
        <TextField
          label="Front image URL"
          value={block.frontImage ?? ""}
          change={(frontImage) => change({ ...block, frontImage })}
        />
        <TextField
          label="Back image URL"
          value={block.backImage ?? ""}
          change={(backImage) => change({ ...block, backImage })}
        />
      </>
    );
  if (block.kind === "convo")
    return (
      <>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={block.fictional}
            onChange={(e) => change({ ...block, fictional: e.target.checked })}
          />
          Fictional or reconstructed
        </label>
        {block.messages.map((message, index) => {
          const update = (patch: Partial<typeof message>) =>
            change({
              ...block,
              messages: block.messages.map((row, i) => (i === index ? { ...row, ...patch } : row)),
            });
          return (
            <fieldset key={index} className="min-w-0 space-y-2 border border-ink/25 p-2">
              <legend>Message {index + 1}</legend>
              <TextField
                label="Speaker"
                value={message.speaker}
                change={(speaker) => update({ speaker })}
              />
              <TextField
                label="Message text"
                multiline
                value={message.text}
                change={(text) => update({ text })}
              />
              <TextField
                label="Avatar URL"
                value={message.avatar ?? ""}
                change={(avatar) => update({ avatar })}
              />
              <Button
                type="button"
                variant="outline"
                disabled={block.messages.length < 2}
                onClick={() =>
                  change({ ...block, messages: block.messages.filter((_, i) => i !== index) })
                }
              >
                Remove message
              </Button>
            </fieldset>
          );
        })}
        <Button
          type="button"
          disabled={block.messages.length >= 24}
          onClick={() =>
            change({ ...block, messages: [...block.messages, { speaker: "", text: "" }] })
          }
        >
          Add message
        </Button>
      </>
    );
  return null;
}
