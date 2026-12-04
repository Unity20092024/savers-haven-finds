import { Button } from "@/components/ui/button";
import { socialCopy, type SocialMetadata } from "@/lib/social-metadata";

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
  const preview = socialCopy(title, description, image, value);
  const showImage = preview.image.startsWith("/") || preview.image.startsWith("https://");
  return (
    <fieldset className="space-y-3 rounded border border-ink/20 p-3">
      <legend className="px-1 font-bold">Social sharing preview</legend>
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
      <div
        className="max-w-md overflow-hidden rounded border border-ink/20 bg-paper"
        aria-label="Social metadata preview"
      >
        {showImage && (
          <img alt="" src={preview.image} className="aspect-video w-full object-cover" />
        )}
        <div className="space-y-1 p-3">
          <p className="text-xs uppercase">Savers Haven</p>
          <p className="break-words font-bold">{preview.title}</p>
          <p className="break-words text-sm">{preview.description}</p>
        </div>
      </div>
      <Button type="button" variant="outline" onClick={() => onChange(undefined)}>
        Restore default sharing metadata
      </Button>
    </fieldset>
  );
}
