import { useQuery } from "@tanstack/react-query";
import { StudioImageUpload } from "./StudioImageUpload";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  searchCopy,
  socialCopy,
  socialImageSource,
  type SocialMetadata,
} from "@/lib/social-metadata";

const input = "mt-1 block w-full rounded border border-ink/40 bg-white px-2 py-2";

export function SocialMetadataFields({
  value = {},
  onChange,
  title,
  description,
  image,
  allowArticleUploads = false,
  searchTitle = title,
  selectMedia = false,
  previewOnly = false,
}: {
  value?: SocialMetadata | undefined;
  onChange: (settings: SocialMetadata | undefined) => void;
  title: string;
  description: string;
  image: string;
  allowArticleUploads?: boolean;
  searchTitle?: string;
  selectMedia?: boolean;
  previewOnly?: boolean;
}) {
  const [platform, setPlatform] = useState<"Google" | "Facebook" | "X" | "LinkedIn">("Google");
  const social = socialCopy(title, description, image, value);
  const search = searchCopy(searchTitle, description, value);
  const preview =
    platform === "Google"
      ? { ...search, image: "" }
      : platform === "X"
        ? {
            title: value.x?.title || social.title,
            description: value.x?.description || social.description,
            image: value.x?.image || social.image,
          }
        : social;
  const stored =
    allowArticleUploads &&
    preview.image.startsWith("storage:") &&
    socialImageSource(preview.image).startsWith("/");
  const signed = useQuery({
    queryKey: ["private-social-preview", preview.image],
    enabled: stored,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await supabase.storage
        .from("product-images")
        .createSignedUrl(preview.image.slice(8), 600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
  const [mediaOpen, setMediaOpen] = useState(false);
  const [unavailableImage, setUnavailableImage] = useState<string>();
  const media = useQuery({
    queryKey: ["seo-existing-media", mediaOpen],
    enabled: selectMedia && mediaOpen,
    queryFn: async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await supabase.storage
        .from("product-images")
        .list("products/article-media", {
          limit: 30,
          sortBy: { column: "created_at", order: "desc" },
        });
      if (error) throw error;
      return data.filter((item) => item.id && /\.jpg$/i.test(item.name));
    },
  });
  const displayImage = stored ? signed.data : socialImageSource(preview.image);
  const showImage =
    displayImage?.startsWith("/") ||
    displayImage?.startsWith("https://") ||
    (stored && displayImage?.startsWith("http://127.0.0.1:"));
  const crop = platform === "X" ? (value.x?.crop ?? value.crop) : value.crop;
  const domain =
    URL.parse(value.canonical || "")?.hostname ||
    (typeof location === "undefined" ? "Savers Haven" : location.hostname);
  const cropField = (
    name: string,
    current: typeof value.crop,
    update: (crop: typeof value.crop) => void,
  ) => (
    <label className="block">
      {name}
      <select
        className={input}
        value={current ?? ""}
        onChange={(event) => {
          const position = event.target.value;
          update(
            position === "top" || position === "center" || position === "bottom"
              ? position
              : undefined,
          );
        }}
      >
        <option value="">Use default crop</option>
        <option value="top">Top</option>
        <option value="center">Center</option>
        <option value="bottom">Bottom</option>
      </select>
    </label>
  );
  const change = (field: keyof SocialMetadata, next: string | boolean) =>
    onChange({ ...value, [field]: next });
  return (
    <fieldset className="space-y-3 rounded border border-ink/20 p-3">
      <legend className="px-1 font-bold">SEO and social previews</legend>
      {!previewOnly && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["seoTitle", "SEO title", 120],
                ["seoDescription", "Meta description", 320],
                ["canonical", "Canonical HTTPS URL", 1200],
                ["focusKeyword", "Focus keyword (editorial guidance)", 80],
                ["secondaryKeywords", "Secondary keywords (comma-separated)", 300],
                ["imageAlt", "Social image alternative text", 180],
                ["caption", "Suggested social post caption", 400],
              ] as const
            ).map(([field, label, max]) => (
              <label key={field}>
                {label}
                <input
                  className={input}
                  type={field === "canonical" ? "url" : "text"}
                  maxLength={max}
                  value={value[field] ?? ""}
                  onChange={(event) => change(field, event.target.value)}
                />
                {(field === "seoTitle" || field === "seoDescription") && (
                  <span className="text-xs">
                    {" "}
                    {
                      (value[field] ?? (field === "seoTitle" ? search.title : search.description))
                        .length
                    }{" "}
                    characters
                  </span>
                )}
              </label>
            ))}
          </div>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={value.noindex === true}
              onChange={(event) => change("noindex", event.target.checked)}
            />
            Ask search engines not to index this page
          </label>
          {!search.description.trim() && (
            <p className="text-sm font-bold">Add a description for the search preview.</p>
          )}
          {value.canonical && URL.parse(value.canonical)?.protocol !== "https:" && (
            <p className="text-sm font-bold">Enter a complete canonical URL.</p>
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={value.automatic !== false}
              onChange={(event) => onChange({ ...value, automatic: event.target.checked })}
            />
            Generate the headline automatically
          </label>
          {value.automatic === false && (
            <label className="block">
              Sharing headline
              <input
                className={input}
                maxLength={120}
                value={value.title ?? ""}
                onChange={(event) => onChange({ ...value, title: event.target.value })}
              />
            </label>
          )}
          <label className="block">
            Sharing description
            <textarea
              className={input}
              maxLength={300}
              value={value.description ?? ""}
              onChange={(event) => onChange({ ...value, description: event.target.value })}
            />
          </label>
          <label className="block">
            Sharing image URL
            <input
              className={input}
              type={allowArticleUploads ? "text" : "url"}
              placeholder="https://"
              value={value.image ?? ""}
              onChange={(event) => onChange({ ...value, image: event.target.value })}
            />
          </label>
          {allowArticleUploads && (
            <StudioImageUpload
              label="Upload Facebook and LinkedIn image"
              onUpload={(image) => onChange({ ...value, image })}
            />
          )}
          {selectMedia && (
            <details onToggle={(event) => setMediaOpen(event.currentTarget.open)}>
              <summary className="cursor-pointer py-2 font-bold">
                Select an existing media image
              </summary>
              {media.isPending && mediaOpen && <p role="status">Loading reusable images…</p>}
              {media.isError && <p role="alert">Reusable images could not be listed.</p>}
              {media.data?.length === 0 && <p>No reusable images found.</p>}
              <ul className="space-y-2">
                {media.data?.map((file) => (
                  <li key={file.name} className="flex flex-wrap items-center gap-2 border-b py-2">
                    <span className="min-w-0 flex-1 wrap-anywhere text-xs">{file.name}</span>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        onChange({ ...value, image: "storage:products/article-media/" + file.name })
                      }
                    >
                      Use for Open Graph
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        onChange({
                          ...value,
                          x: { ...value.x, image: "storage:products/article-media/" + file.name },
                        })
                      }
                    >
                      Use for X
                    </Button>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {cropField("Shared preview crop", value.crop, (crop) => onChange({ ...value, crop }))}
          <details>
            <summary className="cursor-pointer py-2 font-bold">X card overrides</summary>
            <div className="grid gap-2">
              <label>
                X card type
                <select
                  className={input}
                  value={value.x?.card ?? "summary_large_image"}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      x: {
                        ...value.x,
                        card: event.target.value === "summary" ? "summary" : "summary_large_image",
                      },
                    })
                  }
                >
                  <option value="summary_large_image">Large image</option>
                  <option value="summary">Summary</option>
                </select>
              </label>
              {(["title", "description", "image", "imageAlt"] as const).map((field) => (
                <label key={field}>
                  X {field === "imageAlt" ? "image alternative text" : field}
                  <input
                    className={input}
                    type={field === "image" && !allowArticleUploads ? "url" : "text"}
                    maxLength={{ title: 120, description: 300, image: 1200, imageAlt: 180 }[field]}
                    value={value.x?.[field] ?? ""}
                    onChange={(event) =>
                      onChange({ ...value, x: { ...value.x, [field]: event.target.value } })
                    }
                    placeholder="Use shared metadata"
                  />
                </label>
              ))}
              {allowArticleUploads && (
                <StudioImageUpload
                  label="Upload X card image"
                  onUpload={(image) => onChange({ ...value, x: { ...value.x, image } })}
                />
              )}
              {cropField("X preview crop", value.x?.crop, (crop) =>
                onChange({ ...value, x: { ...value.x, crop } }),
              )}
            </div>
          </details>
        </>
      )}
      <label className="block">
        Platform preview
        <select
          className={input}
          value={platform}
          onChange={(event) => setPlatform(event.target.value as typeof platform)}
        >
          {["Google", "Facebook", "X", "LinkedIn"].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <div
        className={`max-w-md overflow-hidden rounded border border-ink/30 ${platform === "X" ? "bg-ink text-paper" : "bg-paper text-ink"}`}
        aria-label={`${platform} simulated preview`}
      >
        {value.caption && platform !== "Google" && (
          <p className="break-words border-b border-current/30 p-3 text-sm">{value.caption}</p>
        )}
        {showImage && displayImage !== unavailableImage && (
          <img
            alt={(platform === "X" ? value.x?.imageAlt : undefined) || value.imageAlt || ""}
            src={displayImage}
            onError={() => setUnavailableImage(displayImage)}
            className={`${platform === "X" ? (value.x?.card === "summary" ? "aspect-square max-w-32" : "aspect-[2]") : "aspect-[1.905]"} w-full object-cover`}
            style={{ objectPosition: crop ? `center ${crop}` : undefined }}
          />
        )}
        {showImage && displayImage === unavailableImage && (
          <p role="status" className="border-b border-current/20 p-3 text-sm">
            The preview image could not load.
          </p>
        )}
        <div className="space-y-1 p-3">
          {platform !== "LinkedIn" && (
            <p className={`break-all text-xs ${platform === "Facebook" ? "uppercase" : ""}`}>
              {domain}
            </p>
          )}
          <p className={`break-words font-bold ${platform === "Google" ? "text-[#1a0dab]" : ""}`}>
            {preview.title}
          </p>
          {platform === "LinkedIn" ? (
            <p className="break-all text-xs">{domain}</p>
          ) : (
            <p className="break-words text-sm">{preview.description}</p>
          )}
        </div>
      </div>
      <p className="text-sm">
        Simulated preview. Crop settings apply here. Facebook and LinkedIn read the shared Open
        Graph image, and each platform controls its published crop. For a published page, use{" "}
        <a
          href="https://developers.facebook.com/tools/debug/"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Meta Sharing Debugger
        </a>
        .
      </p>
      {!previewOnly && (
        <Button type="button" variant="outline" onClick={() => onChange(undefined)}>
          Restore default metadata
        </Button>
      )}
    </fieldset>
  );
}
