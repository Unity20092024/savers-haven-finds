import { ManagementFilters } from "@/components/admin/ManagementFilters";
import { ManagementPagination } from "@/components/admin/ManagementPagination";
import { initialAdminPage } from "@/lib/admin-pagination";
import { ArticleDiagnostics } from "@/components/admin/ArticleDiagnostics";
import { StudioImageUpload } from "@/components/admin/StudioImageUpload";
import { AdminNavigation } from "@/components/admin/AdminNavigation";
import { StructuredArticleFields } from "@/components/admin/StructuredArticleFields";
import { blankBlock, blockTitles } from "@/lib/article-block-starters";
import { z } from "zod";
import { RecordEngagementPanel } from "@/components/admin/RecordEngagementPanel";
import { SocialMetadataFields } from "@/components/admin/SocialMetadataFields";
import { ColorSwatches, StickerThumbnails } from "@/components/admin/AppearanceOptions";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { useMemberId } from "@/lib/community";
import { ArticleContent } from "@/components/articles/ArticleContent";
import {
  articlePalettes,
  articleViewIcons,
  articleFormats,
  articleFormatLabels,
  articleSchema,
  type Article,
  type ArticleBlock,
  type PersonalityQuiz,
  type ArticleGlobal,
  type ArticleInput,
} from "@/lib/articles";
import { articleEditorDataFn, saveArticleFn, saveArticleGlobalsFn } from "@/lib/articles.functions";

export const Route = createFileRoute("/_authenticated/articles-admin")({
  validateSearch: z.object({
    format: z.enum(articleFormats).optional().catch(undefined),
    article: z.uuid().optional().catch(undefined),
  }),
  head: () => ({
    meta: [{ title: "Article editor — Savers Haven" }, { name: "robots", content: "noindex" }],
  }),
  component: ArticleAdmin,
});
const field = "mt-1 block w-full min-w-0 rounded border border-ink/40 bg-white px-2 py-2";
const empty: ArticleInput = {
  slug: "",
  title: "",
  excerpt: "",
  topic: "",
  image_url: "",
  image_alt: "",
  author_name: "Savers Haven",
  author_avatar_url: "",
  blocks: [],
  appearance: {},
  published_at: null,
};
const colors = Object.entries(articlePalettes);

function ArticleAdmin() {
  const { user } = Route.useRouteContext();
  const { format, article } = Route.useSearch();
  const member = useMemberId();
  const [selected, setSelected] = useState(article ?? "");
  const [page, setPage] = useState(initialAdminPage);
  const query = useQuery({
    queryKey: ["article-editor", user.id, page, selected],
    placeholderData: (previous) => previous,
    enabled: member === user.id,
    queryFn: () => articleEditorDataFn({ data: { ...page, id: selected || undefined } }),
  });
  const data = member === user.id ? query.data : undefined;
  return (
    <StorefrontPage title="Article editor">
      {query.isPending && <p role="status">Loading articles…</p>}
      {query.isError && <p role="alert">{query.error.message}</p>}
      {data?.authorized === false && <p role="alert">Administrator access required.</p>}
      {data?.authorized && (
        <>
          <AdminNavigation current="Editorial Studio" />
          <ManagementFilters label="Search article title" value={page} onChange={setPage} />
          {!query.isPlaceholderData && (
            <ManagementPagination
              page={page.page}
              size={page.size}
              total={data.total}
              onPage={(next) => setPage({ ...page, page: next })}
            />
          )}
          {!data.articles.length && !query.isFetching && <p>No articles match this search.</p>}
          <div className="flex flex-wrap items-end gap-4">
            <label className="min-w-48">
              Choose an article
              <select
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
                className={field}
              >
                <option value="">New article</option>
                {data.selected &&
                  !data.articles.some((article) => article.id === data.selected?.id) && (
                    <option value={data.selected.id}>{data.selected.title}</option>
                  )}
                {data.articles.map((article) => (
                  <option key={article.id} value={article.id}>
                    {article.title}
                  </option>
                ))}
              </select>
            </label>
            <Link to="/admin" className="font-bold underline">
              Back to admin
            </Link>
          </div>
          {selected && query.isPlaceholderData && data.selected?.id !== selected && (
            <p role="status">Loading selected article…</p>
          )}
          {selected && !query.isFetching && !data.selected && (
            <p role="alert">Article could not be found.</p>
          )}
          {(!selected || data.selected?.id === selected) && (
            <Editor
              key={`${selected}:${format ?? "article"}`}
              format={format}
              actor={user.id}
              record={selected ? (data.selected ?? undefined) : undefined}
              initialDefaults={data.defaults}
              onSaved={async (id) => {
                if (selected === id) await query.refetch();
                else setSelected(id);
              }}
            />
          )}
        </>
      )}
    </StorefrontPage>
  );
}

function ColorField({
  label,
  value,
  onChange,
  preset = false,
}: {
  label: string;
  value?: string | undefined;
  onChange: (color: string | undefined) => void;
  preset?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="grow">
        {label}
        <input
          type="color"
          className={field}
          value={value ?? articlePalettes.Stone}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      {preset && (
        <div className="w-full">
          <ColorSwatches
            label={`${label} swatches`}
            colors={colors}
            value={value}
            onChange={onChange}
          />
        </div>
      )}
      {preset && (
        <select
          aria-label={label + " preset"}
          className={field}
          value={colors.some(([, color]) => color === value) ? value : ""}
          onChange={(event) => onChange(event.target.value || undefined)}
        >
          <option value="">Custom or inherited</option>
          {colors.map(([name, color]) => (
            <option key={name} value={color}>
              {name}
            </option>
          ))}
        </select>
      )}
      {value && (
        <button
          type="button"
          className="text-sm font-bold underline"
          onClick={() => onChange(undefined)}
        >
          Reset {label.toLowerCase()}
        </button>
      )}
    </div>
  );
}

function Editor({
  record,
  format,
  actor,
  initialDefaults,
  onSaved,
}: {
  record: Article | undefined;
  format: (typeof articleFormats)[number] | undefined;
  actor: string;
  initialDefaults: ArticleGlobal;
  onSaved: (id: string) => Promise<void>;
}) {
  const starter = record ?? {
    ...empty,
    appearance: format ? { format } : {},
    blocks:
      format === "listicle"
        ? [blankBlock("list")]
        : format === "flip-cards"
          ? [blankBlock("flip")]
          : format === "before-after"
            ? [blankBlock("comparison")]
            : format === "convo"
              ? [blankBlock("convo")]
              : format === "gift-guide" || format === "product-roundup"
                ? [blankBlock("heading"), blankBlock("product")]
                : format === "personality-quiz"
                  ? [blankBlock("personality")]
                  : [],
  };
  const draftKey = `savers-editor:${actor}:${record?.id ?? format ?? "new"}`;
  const [article, setArticle] = useState<ArticleInput>(starter);
  const [lastSaved, setLastSaved] = useState(() => JSON.stringify(starter));
  const [pendingDraft, setPendingDraft] = useState<string | null>(() => {
    try {
      const previous = localStorage.getItem(draftKey);
      return previous === JSON.stringify(starter) ? null : previous;
    } catch {
      return null;
    }
  });
  const [previewSize, setPreviewSize] = useState("Desktop");
  const [focus, setFocus] = useState(false);
  const [past, setPast] = useState<ArticleInput["blocks"][]>([]);
  const [future, setFuture] = useState<ArticleInput["blocks"][]>([]);
  const [draggedBlock, setDraggedBlock] = useState<number>();
  const dirty = JSON.stringify(article) !== lastSaved;
  useEffect(() => {
    if (!dirty || pendingDraft) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const autosave = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify(article));
      } catch {
        /* Storage can be disabled. */
      }
    }, 400);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.clearTimeout(autosave);
      window.removeEventListener("beforeunload", warn);
    };
  }, [article, dirty, draftKey, pendingDraft]);
  const currentBlocks = useRef(article.blocks);
  useEffect(() => {
    currentBlocks.current = article.blocks;
  }, [article.blocks]);

  function setBlocks(blocks: ArticleInput["blocks"]) {
    const previous = currentBlocks.current;
    currentBlocks.current = blocks;
    setPast((history) => [...history.slice(-19), previous]);
    setFuture([]);
    setArticle((old) => ({ ...old, blocks }));
  }

  function updateQuiz(quizId: string, patch: (current: PersonalityQuiz) => PersonalityQuiz) {
    const blocks = currentBlocks.current;
    if (!blocks.some((block) => block.kind === "personality" && block.quizId === quizId)) return;
    setBlocks(
      blocks.map((block) =>
        block.kind === "personality" && block.quizId === quizId ? patch(block) : block,
      ),
    );
  }

  const [globals, setGlobals] = useState(initialDefaults);
  const [mode, setMode] = useState<"content" | "appearance">("content");
  const [busy, setBusy] = useState(false);
  const [newKind, setNewKind] = useState<ArticleBlock["kind"]>("paragraph");
  const look = article.appearance;
  const update = <K extends keyof ArticleInput>(key: K, value: ArticleInput[K]) => {
    if (key === "blocks") setBlocks(value as ArticleInput["blocks"]);
    else setArticle((old) => ({ ...old, [key]: value }));
  };
  const appearance = <K extends keyof ArticleInput["appearance"]>(
    key: K,
    value: ArticleInput["appearance"][K],
  ) => {
    setArticle((old) => {
      const next = { ...old.appearance };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return { ...old, appearance: next };
    });
  };
  function updateBlock(index: number, next: ArticleBlock) {
    update(
      "blocks",
      article.blocks.map((block, i) => (i === index ? next : block)),
    );
  }
  function addBlock() {
    setBlocks([...article.blocks, blankBlock(newKind)]);
  }
  function moveBlock(from: number, to: number) {
    const blocks = [...article.blocks];
    const moving = blocks[from];
    if (!moving || !blocks[to] || from === to) return;
    blocks.splice(from, 1);
    blocks.splice(to, 0, moving);
    setBlocks(blocks);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parse = articleSchema.safeParse(article);
    if (!parse.success) {
      toast.error(parse.error.issues[0]?.message ?? "Check your article.");
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const saved = await saveArticleFn({ data: parse.data });
      setArticle(saved);
      setLastSaved(JSON.stringify(saved));
      try {
        localStorage.removeItem(draftKey);
      } catch {
        /* Storage can be disabled. */
      }
      await onSaved(saved.id);
      toast.success(saved.published_at ? "Publication date saved." : "Draft saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save article.");
    } finally {
      setBusy(false);
    }
  }
  const localDate = article.published_at
    ? new Date(
        Date.parse(article.published_at) -
          new Date(article.published_at).getTimezoneOffset() * 60_000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {focus && (
        <Button type="button" onClick={() => setFocus(false)}>
          Exit fullscreen
        </Button>
      )}
      <form
        className={`min-w-0 space-y-4 rounded-lg border border-ink/30 bg-paper p-4 ${focus ? "fixed inset-0 z-50 overflow-y-auto overscroll-contain" : ""}`}
        onSubmit={submit}
      >
        {pendingDraft && (
          <div className="flex flex-wrap gap-2 border border-ink p-2">
            <Button
              type="button"
              onClick={() => {
                try {
                  const recovered = JSON.parse(pendingDraft) as ArticleInput;
                  if (Array.isArray(recovered.blocks)) setArticle(recovered);
                } catch {
                  toast.error("Local copy could not be read.");
                }
                setPendingDraft(null);
              }}
            >
              Recover local draft
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                try {
                  localStorage.removeItem(draftKey);
                } catch {
                  /* Storage can be disabled. */
                }
                setPendingDraft(null);
              }}
            >
              Discard local draft
            </Button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            aria-pressed={focus}
            onClick={() => setFocus(!focus)}
          >
            {focus ? "Exit fullscreen" : "Fullscreen editing"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!past.length}
            onClick={() => {
              const blocks = past.at(-1);
              if (!blocks) return;
              setFuture((next) => [article.blocks, ...next]);
              setPast((before) => before.slice(0, -1));
              setArticle((old) => ({ ...old, blocks }));
            }}
          >
            Undo block edit
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!future.length}
            onClick={() => {
              const blocks = future[0];
              if (!blocks) return;
              setPast((before) => [...before, article.blocks]);
              setFuture((next) => next.slice(1));
              setArticle((old) => ({ ...old, blocks }));
            }}
          >
            Redo block edit
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-pressed={mode === "content"}
            onClick={() => setMode("content")}
          >
            Content
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-pressed={mode === "appearance"}
            onClick={() => setMode("appearance")}
          >
            Article Appearance
          </Button>
        </div>
        {mode === "appearance" && (
          <>
            <SocialMetadataFields
              allowArticleUploads
              title={article.title}
              description={article.excerpt}
              image={article.image_url}
              value={look.social}
              onChange={(social) => appearance("social", social)}
            />
            <ArticleDiagnostics article={article} />
          </>
        )}
        {mode === "content" ? (
          <>
            <label className="block">
              Headline
              <input
                required
                className={field}
                maxLength={160}
                value={article.title}
                onChange={(event) => {
                  const title = event.target.value;
                  setArticle({
                    ...article,
                    title,
                    slug:
                      !record?.first_published_at &&
                      !(record?.published_at && Date.parse(record.published_at) <= Date.now()) &&
                      article.slug ===
                        article.title
                          .toLowerCase()
                          .trim()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-|-$/g, "")
                        ? title
                            .toLowerCase()
                            .trim()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/^-|-$/g, "")
                            .slice(0, 140)
                        : article.slug,
                  });
                }}
              />
            </label>
            <label className="block">
              Permanent URL slug
              <input
                readOnly={
                  !!record?.first_published_at ||
                  (!!record?.published_at && Date.parse(record.published_at) <= Date.now())
                }
                className={field}
                required
                maxLength={140}
                pattern="[a-z0-9][a-z0-9\\-]{0,139}"
                value={article.slug}
                onChange={(event) => update("slug", event.target.value)}
              />
            </label>
            <label className="block">
              Article excerpt
              <textarea
                className={field}
                maxLength={600}
                value={article.excerpt}
                onChange={(event) => update("excerpt", event.target.value)}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["topic", "Topic", 60],
                  ["author_name", "Author name", 80],
                  ["image_url", "Featured image URL", 1200],
                  ["image_alt", "Featured image description", 180],
                  ["author_avatar_url", "Author profile picture URL", 1200],
                ] as const
              ).map(([name, label, max]) => (
                <label key={name}>
                  {label}
                  <input
                    type="text"
                    className={field}
                    maxLength={max}
                    value={article[name]}
                    onChange={(event) => update(name, event.target.value)}
                  />
                </label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <StudioImageUpload
                label="Upload featured image"
                onUpload={(url) => update("image_url", url)}
              />
              <StudioImageUpload
                label="Upload author photo"
                onUpload={(url) => update("author_avatar_url", url)}
              />
            </div>
            <label className="block">
              Content format
              <select
                className={field}
                value={look.format ?? "article"}
                onChange={(event) => appearance("format", event.target.value as typeof format)}
              >
                {articleFormats.map((name) => (
                  <option key={name} value={name}>
                    {articleFormatLabels[name]}
                  </option>
                ))}
              </select>
            </label>
            <h2 className="font-display text-lg uppercase">Article blocks</h2>
            {article.blocks.map((block, index) => (
              <fieldset
                key={index}
                className="min-w-0 space-y-2 rounded border border-ink/20 p-3"
                onDragOver={(event) => {
                  if (draggedBlock !== undefined) event.preventDefault();
                }}
                onDrop={(event) => {
                  if (draggedBlock === undefined) return;
                  event.preventDefault();
                  moveBlock(draggedBlock, index);
                  setDraggedBlock(undefined);
                }}
              >
                <legend className="px-1 capitalize font-bold">
                  {index + 1}. {block.kind}
                </legend>
                <span
                  draggable
                  className="hidden w-fit cursor-grab rounded border border-ink/30 px-2 py-1 text-xs font-bold md:block"
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", String(index));
                    event.dataTransfer.effectAllowed = "move";
                    setDraggedBlock(index);
                  }}
                  onDragEnd={() => setDraggedBlock(undefined)}
                >
                  Drag to reorder
                </span>
                {"text" in block && (
                  <label className="block">
                    {block.kind === "product" ? "Link label" : "Text"}
                    <textarea
                      className={field}
                      value={block.text}
                      onChange={(event) =>
                        updateBlock(index, { ...block, text: event.target.value })
                      }
                    />
                  </label>
                )}
                {block.kind === "image" && (
                  <>
                    <label className="block">
                      Image URL
                      <input
                        className={field}
                        type="text"
                        value={block.url}
                        onChange={(event) =>
                          updateBlock(index, { ...block, url: event.target.value })
                        }
                      />
                    </label>
                    <StudioImageUpload
                      label="Upload inline image"
                      onUpload={(url) => updateBlock(index, { ...block, url })}
                    />
                    <label className="block">
                      Image description
                      <input
                        className={field}
                        value={block.alt}
                        onChange={(event) =>
                          updateBlock(index, { ...block, alt: event.target.value })
                        }
                      />
                    </label>
                  </>
                )}
                {block.kind === "product" && (
                  <label className="block">
                    Product slug
                    <input
                      className={field}
                      value={block.slug}
                      onChange={(event) =>
                        updateBlock(index, { ...block, slug: event.target.value })
                      }
                    />
                  </label>
                )}
                {block.kind === "quote" && (
                  <>
                    <label className="block">
                      Attribution
                      <input
                        className={field}
                        value={block.attribution}
                        onChange={(event) =>
                          updateBlock(index, { ...block, attribution: event.target.value })
                        }
                      />
                    </label>
                    <label className="block">
                      Quote style
                      <select
                        className={field}
                        value={block.style}
                        onChange={(event) =>
                          updateBlock(index, {
                            ...block,
                            style: event.target.value === "raised" ? "raised" : "minimal",
                          })
                        }
                      >
                        <option value="minimal">Minimal editorial</option>
                        <option value="raised">Dimensional box</option>
                      </select>
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(
                        [
                          ["background", "Quote background"],
                          ["border", "Quote border"],
                          ["foreground", "Quote text color"],
                          ["accent", "Quotation mark color"],
                        ] as const
                      ).map(([key, label]) => (
                        <ColorField
                          key={key}
                          preset={key === "background"}
                          label={label}
                          value={block[key]}
                          onChange={(value) => updateBlock(index, { ...block, [key]: value })}
                        />
                      ))}
                    </div>
                  </>
                )}
                <StructuredArticleFields
                  block={block}
                  change={(next) => updateBlock(index, next)}
                  updateQuiz={updateQuiz}
                />
                <div className="flex flex-wrap gap-3 text-sm font-bold">
                  <button
                    type="button"
                    className="underline"
                    disabled={!index}
                    onClick={() => moveBlock(index, index - 1)}
                  >
                    Move block up
                  </button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={index === article.blocks.length - 1}
                    onClick={() => moveBlock(index, index + 1)}
                  >
                    Move block down
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setBlocks([
                        ...article.blocks.slice(0, index + 1),
                        block.kind === "personality"
                          ? { ...structuredClone(block), quizId: crypto.randomUUID() }
                          : structuredClone(block),
                        ...article.blocks.slice(index + 1),
                      ])
                    }
                  >
                    Duplicate block
                  </Button>
                  <button
                    type="button"
                    className="underline"
                    onClick={() =>
                      update(
                        "blocks",
                        article.blocks.filter((_, i) => i !== index),
                      )
                    }
                  >
                    Remove block
                  </button>
                </div>
              </fieldset>
            ))}
            <div className="flex items-end gap-3">
              <label className="grow">
                Block type
                <select
                  className={field}
                  value={newKind}
                  onChange={(event) => setNewKind(event.target.value as ArticleBlock["kind"])}
                >
                  {Object.entries(blockTitles).map(([kind, label]) => (
                    <option key={kind} value={kind}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                type="button"
                variant="outline"
                disabled={article.blocks.length >= 100}
                onClick={addBlock}
              >
                Add block
              </Button>
            </div>
          </>
        ) : (
          <>
            <h2 className="font-display text-lg uppercase">Information strip and contents</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["stripBackground", "Strip background"],
                  ["stripText", "Strip text"],
                  ["eyeColor", "Eye icon color"],
                  ["contentsBackground", "Contents background"],
                  ["contentsBorder", "Contents border"],
                  ["contentsText", "Contents text"],
                  ["contentsAccent", "Contents icon and accent"],
                  ["badgeColor", "Topic badge background"],
                  ["badgeTextColor", "Topic badge text"],
                ] as const
              ).map(([key, label]) => (
                <ColorField
                  key={key}
                  label={label}
                  preset={key.endsWith("Background")}
                  value={look[key]}
                  onChange={(color) => appearance(key, color)}
                />
              ))}
              {(
                [
                  ["contentsVisible", "Contents box"],
                  ["badgeVisible", "Topic badge"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={look[key] ?? globals.defaults[key] ?? true}
                    onChange={(event) => appearance(key, event.target.checked)}
                  />
                  {label}
                </label>
              ))}
              <label>
                Image sticker
                <select
                  className={field}
                  value={look.sticker ?? ""}
                  onChange={(event) =>
                    appearance(
                      "sticker",
                      event.target.value as ArticleInput["appearance"]["sticker"],
                    )
                  }
                >
                  <option value="">None</option>
                  <option value="trending">Red trending arrow</option>
                  <option value="fire">Flame</option>
                  <option value="heart">Heart</option>
                </select>
              </label>
              <div className="sm:col-span-2">
                <StickerThumbnails
                  value={look.sticker}
                  options={["trending", "fire", "heart"]}
                  onChange={(kind) => appearance("sticker", kind)}
                />
              </div>
              <label>
                Sticker corner
                <select
                  className={field}
                  value={look.stickerSide ?? "right"}
                  onChange={(event) =>
                    appearance("stickerSide", event.target.value === "left" ? "left" : "right")
                  }
                >
                  <option value="left">Top left</option>
                  <option value="right">Top right</option>
                </select>
              </label>
              <label>
                Sticker size
                <input
                  className={field}
                  type="number"
                  min={24}
                  max={96}
                  placeholder="Automatic"
                  value={look.stickerSize ?? ""}
                  onChange={(event) =>
                    appearance("stickerSize", event.target.value ? +event.target.value : undefined)
                  }
                />
              </label>
              <label>
                Topic badge style
                <select
                  className={field}
                  value={look.badgeStyle ?? "angled"}
                  onChange={(event) =>
                    appearance(
                      "badgeStyle",
                      event.target.value as ArticleInput["appearance"]["badgeStyle"],
                    )
                  }
                >
                  <option value="angled">Angled</option>
                  <option value="raised">Raised</option>
                  <option value="ribbon">Ribbon</option>
                </select>
              </label>
              <label>
                Topic badge corner
                <select
                  className={field}
                  value={look.badgeSide ?? "left"}
                  onChange={(event) =>
                    appearance("badgeSide", event.target.value === "right" ? "right" : "left")
                  }
                >
                  <option value="left">Bottom left</option>
                  <option value="right">Bottom right</option>
                </select>
              </label>
              <label>
                Card layout
                <select
                  className={field}
                  value={look.cardLayout ?? "image"}
                  onChange={(event) =>
                    appearance(
                      "cardLayout",
                      event.target.value as ArticleInput["appearance"]["cardLayout"],
                    )
                  }
                >
                  <option value="image">Image with headline below</option>
                  <option value="overlay">Headline overlay</option>
                  <option value="horizontal">Horizontal</option>
                </select>
              </label>
            </div>
            <Button type="button" variant="outline" onClick={() => update("appearance", {})}>
              Restore Defaults
            </Button>
            <fieldset className="space-y-3 border-t border-ink/20 pt-4">
              <legend className="font-bold">Global article appearance</legend>
              <ColorField
                label="Default strip background"
                preset
                value={globals.defaults.stripBackground}
                onChange={(value) =>
                  setGlobals({
                    ...globals,
                    defaults: { ...globals.defaults, stripBackground: value },
                  })
                }
              />
              <ColorField
                label="Default contents background"
                preset
                value={globals.defaults.contentsBackground}
                onChange={(value) =>
                  setGlobals({
                    ...globals,
                    defaults: { ...globals.defaults, contentsBackground: value },
                  })
                }
              />
              <p>Rotate these colors when an article has no background override.</p>
              <div className="flex flex-wrap gap-3">
                {colors.map(([name, color]) => (
                  <label key={name} className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={globals.rotation.includes(color)}
                      onChange={(event) =>
                        setGlobals({
                          ...globals,
                          rotation: event.target.checked
                            ? [...globals.rotation, color]
                            : globals.rotation.filter((item) => item !== color),
                        })
                      }
                    />
                    {name}
                  </label>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  try {
                    setGlobals(await saveArticleGlobalsFn({ data: globals }));
                    toast.success("Global appearance saved.");
                  } catch {
                    toast.error("Could not save global appearance.");
                  }
                }}
              >
                Save global appearance
              </Button>
            </fieldset>
          </>
        )}
        <label className="block">
          Icon beside article views
          <select
            className={field}
            value={look.viewIcon ?? "inherit"}
            onChange={(event) =>
              appearance(
                "viewIcon",
                articleViewIcons.find((name) => name === event.target.value),
              )
            }
          >
            <option value="inherit">Inherit from appearance</option>
            {articleViewIcons.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <RecordEngagementPanel key={article.id ?? "new"} kind="article" id={article.id} />
        <div className="space-y-2 border-t border-ink/20 pt-4">
          <label className="block">
            Publish or schedule
            <input
              className={field}
              type="datetime-local"
              value={localDate}
              onChange={(event) =>
                update(
                  "published_at",
                  event.target.value ? new Date(event.target.value).toISOString() : null,
                )
              }
            />
          </label>
          <p className="text-sm">
            Leave the publication date empty to save a draft. Times use your device time zone.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => update("published_at", new Date().toISOString())}
            >
              Publish now
            </Button>
            <Button type="submit" variant="brutalBlack" disabled={busy}>
              Save article
            </Button>
          </div>
        </div>
      </form>
      <section className="min-w-0 space-y-4 rounded-lg border border-ink/30 bg-paper p-4">
        <h2 className="font-display uppercase">Live article preview</h2>
        {article.id && (
          <a
            className="inline-flex min-h-11 items-center font-bold underline"
            href={`/article-preview?id=${article.id}`}
            onClick={() => {
              if (dirty) {
                try {
                  localStorage.setItem(draftKey, JSON.stringify(article));
                } catch {
                  /* Saved preview remains available. */
                }
              }
            }}
          >
            Open private article preview
          </a>
        )}
        <label className="block">
          Preview width
          <select
            className={field}
            value={previewSize}
            onChange={(event) => setPreviewSize(event.target.value)}
          >
            {["Mobile", "Tablet", "Desktop"].map((size) => (
              <option key={size}>{size}</option>
            ))}
          </select>
        </label>
        <div className="overflow-x-auto p-1">
          <div
            className="mx-auto min-w-0"
            style={{
              width: previewSize === "Mobile" ? 375 : previewSize === "Tablet" ? 768 : "100%",
            }}
          >
            <ArticleContent
              article={article}
              globals={globals}
              views={record?.view_count ?? 0}
              preview
            />
          </div>
        </div>
      </section>
    </div>
  );
}
