import { useState } from "react";
import { Button } from "@/components/ui/button";
import { searchCopy, socialCopy, type SocialMetadata } from "@/lib/social-metadata";

const input = "mt-1 block w-full rounded border border-ink/40 bg-white px-2 py-2";

export function SocialMetadataFields({
  value = {},
  onChange,
  title,
  description,
  image,
}: {
  value?: SocialMetadata | undefined;
  onChange: (settings: SocialMetadata | undefined) => void;
  title: string;
  description: string;
  image: string;
}) {
  const [platform, setPlatform] = useState<"Google" | "Facebook" | "X" | "LinkedIn">("Google");
  const social = socialCopy(title, description, image, value);
  const search = searchCopy(title, description, value);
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
  const showImage = preview.image.startsWith("/") || preview.image.startsWith("https://");
  const domain =
    URL.parse(value.canonical || "")?.hostname ||
    (typeof location === "undefined" ? "Savers Haven" : location.hostname);
  const change = (field: keyof SocialMetadata, next: string | boolean) =>
    onChange({ ...value, [field]: next });
  return (
    <fieldset className="space-y-3 rounded border border-ink/20 p-3">
      <legend className="px-1 font-bold">SEO and social previews</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["seoTitle", "SEO title", 120],
            ["seoDescription", "Meta description", 320],
            ["canonical", "Canonical HTTPS URL", 1200],
            ["focusKeyword", "Focus keyword (editorial guidance)", 80],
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
      {value.canonical && !URL.parse(value.canonical) && (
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
          type="url"
          placeholder="https://"
          value={value.image ?? ""}
          onChange={(event) => onChange({ ...value, image: event.target.value })}
        />
      </label>
      <details>
        <summary className="cursor-pointer py-2 font-bold">X card overrides</summary>
        <div className="grid gap-2">
          {(["title", "description", "image"] as const).map((field) => (
            <label key={field}>
              X {field}
              <input
                className={input}
                type={field === "image" ? "url" : "text"}
                value={value.x?.[field] ?? ""}
                onChange={(event) =>
                  onChange({ ...value, x: { ...value.x, [field]: event.target.value } })
                }
                placeholder="Use shared metadata"
              />
            </label>
          ))}
        </div>
      </details>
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
        {showImage && (
          <img alt="" src={preview.image} className="aspect-[1.905] w-full object-cover" />
        )}
        <div className="space-y-1 p-3">
          <p className="break-all text-xs">{domain}</p>
          <p className={`break-words font-bold ${platform === "Google" ? "text-[#1a0dab]" : ""}`}>
            {preview.title}
          </p>
          <p className="break-words text-sm">{preview.description}</p>
        </div>
      </div>
      <p className="text-sm">
        Simulated preview. Facebook and LinkedIn use shared Open Graph metadata. For a published
        page, use{" "}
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
      <Button type="button" variant="outline" onClick={() => onChange(undefined)}>
        Restore default metadata
      </Button>
    </fieldset>
  );
}
