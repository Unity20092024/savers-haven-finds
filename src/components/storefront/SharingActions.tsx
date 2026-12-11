import { useSyncExternalStore } from "react";
import { toast } from "sonner";

const subscribe = () => () => {};
const canShare = () => typeof navigator.share === "function";

export function SharingActions({ url, title }: { url: string; title: string }) {
  const native = useSyncExternalStore(subscribe, canShare, () => false);
  const facebook = new URL("https://www.facebook.com/sharer/sharer.php");
  facebook.searchParams.set("u", url);
  const action = "inline-flex min-h-11 items-center rounded px-2 text-sm font-semibold underline";
  return (
    <div className="flex flex-wrap items-center gap-x-1" role="group" aria-label="Sharing options">
      <a className={action} href={facebook.href} target="_blank" rel="noopener noreferrer">
        Share on Facebook
      </a>
      {native && (
        <button
          className={action}
          type="button"
          onClick={async () => {
            try {
              await navigator.share({ title, url });
            } catch (error) {
              if (!(error instanceof DOMException && error.name === "AbortError"))
                toast.error("Could not share this link.");
            }
          }}
        >
          Share
        </button>
      )}
      <button
        className={action}
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            toast.success("Link copied.");
          } catch {
            toast.error("Could not copy this link.");
          }
        }}
      >
        Copy link
      </button>
    </div>
  );
}
