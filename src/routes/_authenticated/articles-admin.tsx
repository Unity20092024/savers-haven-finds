import { SocialMetadataFields } from "@/components/admin/SocialMetadataFields";
import { ColorSwatches, StickerThumbnails } from "@/components/admin/AppearanceOptions";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { useMemberId } from "@/lib/community";
import { ArticleContent } from "@/components/articles/ArticleContent";
import {
  articlePalettes,
  articleSchema,
  type Article,
  type ArticleBlock,
  type ArticleGlobal,
  type ArticleInput,
} from "@/lib/articles";
import { articleEditorDataFn, saveArticleFn, saveArticleGlobalsFn } from "@/lib/articles.functions";

export const Route = createFileRoute("/_authenticated/articles-admin")({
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
  const member = useMemberId();
  const query = useQuery({
    queryKey: ["article-editor", user.id],
    enabled: member === user.id,
    queryFn: () => articleEditorDataFn(),
  });
  const [selected, setSelected] = useState("");
  const data = member === user.id ? query.data : undefined;
  return (
    <StorefrontPage title="Article editor">
      {query.isPending && <p role="status">Loading articles…</p>}
      {query.isError && <p role="alert">{query.error.message}</p>}
      {data?.authorized === false && <p role="alert">Administrator access required.</p>}
      {data?.authorized && (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <label className="min-w-48">
              Choose an article
              <select
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
                className={field}
              >
                <option value="">New article</option>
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
          <Editor
            key={selected}
            record={data.articles.find((item) => item.id === selected)}
            initialDefaults={data.defaults}
            onSaved={async (id) => {
              await query.refetch();
              setSelected(id);
            }}
          />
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
  initialDefaults,
  onSaved,
}: {
  record: Article | undefined;
  initialDefaults: ArticleGlobal;
  onSaved: (id: string) => Promise<void>;
}) {
  const [article, setArticle] = useState<ArticleInput>(record ?? empty);
  const [globals, setGlobals] = useState(initialDefaults);
  const [mode, setMode] = useState<"content" | "appearance">("content");
  const [busy, setBusy] = useState(false);
  const [newKind, setNewKind] = useState<ArticleBlock["kind"]>("paragraph");
  const look = article.appearance;
  const update = <K extends keyof ArticleInput>(key: K, value: ArticleInput[K]) =>
    setArticle((old) => ({ ...old, [key]: value }));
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
    const starters: Record<ArticleBlock["kind"], ArticleBlock> = {
      paragraph: { kind: "paragraph", text: "" },
      heading: { kind: "heading", text: "" },
      image: { kind: "image", url: "", alt: "" },
      product: { kind: "product", slug: "", text: "" },
      quote: { kind: "quote", text: "", attribution: "", style: "minimal" },
    };
    update("blocks", [...article.blocks, starters[newKind]]);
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
      <form
        className="min-w-0 space-y-4 rounded-lg border border-ink/30 bg-paper p-4"
        onSubmit={submit}
      >
        <div className="flex flex-wrap gap-2">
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
          <SocialMetadataFields
            title={article.title}
            description={article.excerpt}
            image={article.image_url}
            value={look.social}
            onChange={(social) => appearance("social", social)}
          />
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
                    type={name.endsWith("_url") ? "url" : "text"}
                    className={field}
                    maxLength={max}
                    value={article[name]}
                    onChange={(event) => update(name, event.target.value)}
                  />
                </label>
              ))}
            </div>
            <h2 className="font-display text-lg uppercase">Article blocks</h2>
            {article.blocks.map((block, index) => (
              <fieldset key={index} className="min-w-0 space-y-2 rounded border border-ink/20 p-3">
                <legend className="px-1 capitalize font-bold">
                  {index + 1}. {block.kind}
                </legend>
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
                        type="url"
                        value={block.url}
                        onChange={(event) =>
                          updateBlock(index, { ...block, url: event.target.value })
                        }
                      />
                    </label>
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
                <div className="flex flex-wrap gap-3 text-sm font-bold">
                  <button
                    type="button"
                    className="underline"
                    disabled={!index}
                    onClick={() => {
                      const blocks = [...article.blocks];
                      const previous = blocks[index - 1];
                      if (!previous) return;
                      blocks[index] = previous;
                      blocks[index - 1] = block;
                      update("blocks", blocks);
                    }}
                  >
                    Move block up
                  </button>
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
                  <option value="paragraph">Paragraph</option>
                  <option value="heading">Heading</option>
                  <option value="quote">Quote</option>
                  <option value="image">Image</option>
                  <option value="product">Related product</option>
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
                  ["showFlame", "Flame icon"],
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
        <ArticleContent
          article={article}
          globals={globals}
          views={record?.view_count ?? 0}
          preview
        />
      </section>
    </div>
  );
}
