import { cardStickers, stickerOptions } from "@/lib/card-appearance";
import { ArticleActivityPicker } from "./ArticleActivityPicker";
import { StudioImageUpload } from "@/components/admin/StudioImageUpload";
import type { ArticleListEntry } from "@/lib/articles";
import { Button } from "@/components/ui/button";
import type { ArticleBlock, PersonalityQuiz } from "@/lib/articles";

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
      <StudioImageUpload
        label={`Upload ${label.toLowerCase()}`}
        onUpload={(url) => change({ ...photo, url })}
      />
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
  updateQuiz,
}: {
  block: ArticleBlock;
  change: (block: ArticleBlock) => void;
  updateQuiz: (quizId: string, patch: (current: PersonalityQuiz) => PersonalityQuiz) => void;
}) {
  if (block.kind === "activity")
    return (
      <ArticleActivityPicker
        activityId={block.activityId}
        onChange={(activityId) => change({ ...block, activityId })}
      />
    );
  if (block.kind === "personality") {
    const { outcomes, questions } = block;
    return (
      <div className="space-y-4">
        <p className="text-sm">
          Assign points to one or more outcomes for each answer. The highest score wins. Ties use
          the first matching outcome in this list.
        </p>
        <fieldset className="min-w-0 space-y-2 border border-ink/25 p-2">
          <legend>Quiz introduction</legend>
          <TextField
            label="Quiz headline"
            value={block.title ?? ""}
            change={(title) => change({ ...block, title })}
          />
          <TextField
            label="Introductory description"
            value={block.intro ?? ""}
            change={(intro) => change({ ...block, intro })}
            multiline
          />
          <TextField
            label="Quiz cover image URL"
            value={block.coverImage ?? ""}
            change={(coverImage) => change({ ...block, coverImage })}
          />
          <StudioImageUpload
            label="Upload quiz cover"
            onUpload={(coverImage) =>
              updateQuiz(block.quizId, (current) => ({ ...current, coverImage }))
            }
          />
          <TextField
            label="Quiz cover alternative text"
            value={block.coverAlt ?? ""}
            change={(coverAlt) => change({ ...block, coverAlt })}
          />
          <label className="block">
            Quiz reaction sticker
            <select
              className={field}
              value={block.sticker ?? ""}
              onChange={(event) =>
                change({
                  ...block,
                  sticker: cardStickers.find((kind) => kind === event.target.value),
                })
              }
            >
              {cardStickers.map((kind) => (
                <option key={kind} value={kind}>
                  {kind ? stickerOptions[kind] : "None"}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
          {outcomes.map((outcome, index) => {
            const patch = (fields: Partial<typeof outcome>) =>
              change({
                ...block,
                outcomes: outcomes.map((item, i) => (i === index ? { ...item, ...fields } : item)),
              });
            return (
              <fieldset key={outcome.id} className="min-w-0 space-y-2 border border-ink/25 p-2">
                <legend>Outcome {index + 1}</legend>
                <TextField
                  label="Result title"
                  value={outcome.title}
                  change={(title) => patch({ title })}
                />
                <TextField
                  label="Result description"
                  value={outcome.description}
                  change={(description) => patch({ description })}
                  multiline
                />
                <TextField
                  label="Result image URL"
                  value={outcome.image ?? ""}
                  change={(image) => patch({ image })}
                />
                <StudioImageUpload
                  label="Upload result image"
                  onUpload={(image) =>
                    updateQuiz(block.quizId, (current) => ({
                      ...current,
                      outcomes: current.outcomes.map((entry) =>
                        entry.id === outcome.id ? { ...entry, image } : entry,
                      ),
                    }))
                  }
                />
                <TextField
                  label="Result image alternative text"
                  value={outcome.alt ?? ""}
                  change={(alt) => patch({ alt })}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={outcomes.length <= 2}
                  onClick={() => {
                    change({
                      ...block,
                      outcomes: outcomes.filter((item) => item.id !== outcome.id),
                      questions: questions.map((question) => ({
                        ...question,
                        options: question.options.map((option) => ({
                          ...option,
                          weights: Object.fromEntries(
                            Object.entries(option.weights).filter(([key]) => key !== outcome.id),
                          ),
                        })),
                      })),
                    });
                  }}
                >
                  Remove outcome
                </Button>
              </fieldset>
            );
          })}
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={outcomes.length >= 6}
          onClick={() =>
            change({
              ...block,
              outcomes: [...outcomes, { id: crypto.randomUUID(), title: "", description: "" }],
            })
          }
        >
          Add outcome
        </Button>
        {questions.map((question, index) => {
          const patch = (next: typeof question) =>
            change({
              ...block,
              questions: questions.map((item, i) => (i === index ? next : item)),
            });
          return (
            <fieldset key={index} className="min-w-0 space-y-3 border border-ink/25 p-2">
              <legend>Question {index + 1}</legend>
              <TextField
                label="Question text"
                value={question.prompt}
                change={(prompt) => patch({ ...question, prompt })}
              />
              {question.options.map((option, optionIndex) => {
                const patchOption = (next: typeof option) =>
                  patch({
                    ...question,
                    options: question.options.map((item, i) => (i === optionIndex ? next : item)),
                  });
                return (
                  <fieldset
                    key={optionIndex}
                    className="min-w-0 space-y-2 border border-ink/25 p-2"
                  >
                    <legend>Answer {optionIndex + 1}</legend>
                    <TextField
                      label="Answer text"
                      value={option.title}
                      change={(title) => patchOption({ ...option, title })}
                    />
                    <TextField
                      label="Answer emoji"
                      value={option.emoji ?? ""}
                      change={(emoji) => patchOption({ ...option, emoji })}
                    />
                    <TextField
                      label="Answer image URL"
                      value={option.image ?? ""}
                      change={(image) => patchOption({ ...option, image })}
                    />
                    <StudioImageUpload
                      label={`Upload answer ${optionIndex + 1} image`}
                      onUpload={(image) =>
                        updateQuiz(block.quizId, (current) => ({
                          ...current,
                          questions: current.questions.map((entry) => ({
                            ...entry,
                            options: entry.options.map((answer) =>
                              answer.weights === option.weights ? { ...answer, image } : answer,
                            ),
                          })),
                        }))
                      }
                    />
                    <TextField
                      label="Answer image alternative text"
                      value={option.alt ?? ""}
                      change={(alt) => patchOption({ ...option, alt })}
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      {outcomes.map((outcome, outcomeIndex) => (
                        <label key={outcome.id} className="wrap-anywhere">
                          {outcome.title || `Outcome ${outcomeIndex + 1}`} points{" "}
                          <input
                            type="number"
                            className={field}
                            min={0}
                            max={10}
                            step={1}
                            value={option.weights[outcome.id] ?? 0}
                            onChange={(event) =>
                              patchOption({
                                ...option,
                                weights: {
                                  ...option.weights,
                                  [outcome.id]: Number(event.target.value),
                                },
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={question.options.length <= 2}
                      onClick={() =>
                        patch({
                          ...question,
                          options: question.options.filter((_, i) => i !== optionIndex),
                        })
                      }
                    >
                      Remove answer
                    </Button>
                  </fieldset>
                );
              })}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={question.options.length >= 6}
                  onClick={() =>
                    patch({
                      ...question,
                      options: [...question.options, { title: "", weights: {} }],
                    })
                  }
                >
                  Add answer
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={questions.length <= 1}
                  onClick={() =>
                    change({ ...block, questions: questions.filter((_, i) => i !== index) })
                  }
                >
                  Remove question
                </Button>
              </div>
            </fieldset>
          );
        })}
        <Button
          type="button"
          variant="outline"
          disabled={questions.length >= 15}
          onClick={() =>
            change({
              ...block,
              questions: [
                ...questions,
                {
                  prompt: "",
                  options: [
                    { title: "", weights: {} },
                    { title: "", weights: {} },
                  ],
                },
              ],
            })
          }
        >
          Add question
        </Button>
      </div>
    );
  }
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
  if (block.kind === "list") {
    const update = (at: number, item: ArticleListEntry) =>
      change({ ...block, items: block.items.map((old, index) => (index === at ? item : old)) });
    return (
      <div className="space-y-3">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={block.ordered}
            onChange={(e) => change({ ...block, ordered: e.target.checked })}
          />
          Numbered list
        </label>
        {block.items.map((value, index) => {
          const item = typeof value === "string" ? { text: value } : value;
          return (
            <fieldset key={index} className="min-w-0 space-y-2 border border-ink/25 p-2">
              <legend>List item {index + 1}</legend>
              <TextField
                label="Item text"
                value={item.text}
                change={(text) => update(index, { ...item, text })}
                multiline
              />
              <TextField
                label="Catalog product slug (optional)"
                value={item.product ?? ""}
                change={(product) =>
                  update(index, { ...item, product: product.trim() || undefined })
                }
              />
              <details open={item.photo ? true : undefined}>
                <summary className="cursor-pointer font-bold">Item image</summary>
                <PhotoFields
                  label="Item photo"
                  photo={item.photo ?? blankPhoto}
                  change={(photo) => update(index, { ...item, photo })}
                />
                {item.photo && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => update(index, { ...item, photo: undefined })}
                  >
                    Remove image
                  </Button>
                )}
              </details>
              <Button
                type="button"
                variant="outline"
                disabled={block.items.length === 1}
                onClick={() =>
                  change({ ...block, items: block.items.filter((_, i) => i !== index) })
                }
              >
                Remove item
              </Button>
            </fieldset>
          );
        })}
        <Button
          type="button"
          variant="outline"
          disabled={block.items.length >= 40}
          onClick={() => change({ ...block, items: [...block.items, ""] })}
        >
          Add list item
        </Button>
      </div>
    );
  }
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
        <StudioImageUpload
          label="Upload front image"
          onUpload={(frontImage) => change({ ...block, frontImage })}
        />
        <TextField
          label="Back image URL"
          value={block.backImage ?? ""}
          change={(backImage) => change({ ...block, backImage })}
        />
        <StudioImageUpload
          label="Upload back image"
          onUpload={(backImage) => change({ ...block, backImage })}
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
              <StudioImageUpload
                label="Upload speaker avatar"
                onUpload={(avatar) => update({ avatar })}
              />
              <label className="block">
                Message alignment
                <select
                  className={field}
                  value={message.side ?? ""}
                  onChange={(e) =>
                    update({
                      side:
                        e.target.value === "left" || e.target.value === "right"
                          ? e.target.value
                          : undefined,
                    })
                  }
                >
                  <option value="">Alternate automatically</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </label>
              <label className="block">
                Displayed time (optional)
                <input
                  className={field}
                  type="time"
                  value={message.timestamp ?? ""}
                  onChange={(e) => update({ timestamp: e.target.value || undefined })}
                />
              </label>
              <details open={message.photo ? true : undefined}>
                <summary className="cursor-pointer font-bold">Message photo</summary>
                <PhotoFields
                  label="Conversation photo"
                  photo={message.photo ?? blankPhoto}
                  change={(photo) => update({ photo })}
                />
                {message.photo && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => update({ photo: undefined })}
                  >
                    Remove image
                  </Button>
                )}
              </details>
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
