import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

export function ShareGraphicButton({
  slug,
  title,
  caption,
  image,
}: {
  slug: string;
  title: string;
  caption: string;
  image?: string | undefined;
}) {
  const [busy, setBusy] = useState(false);
  async function download() {
    if (busy) return;
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 630;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      let photo: HTMLImageElement | undefined;
      if (image) {
        const url = new URL(image, window.location.origin);
        if (url.origin === window.location.origin) {
          const candidate = new Image();
          candidate.src = url.href;
          try {
            await candidate.decode();
            photo = candidate;
          } catch {
            /* Typography is the fallback. */
          }
        }
      }
      context.fillStyle = "#111111";
      context.fillRect(0, 0, 1200, 630);
      context.fillStyle = "#ffe20b";
      context.fillRect(0, 0, 1200, 18);
      context.fillStyle = "#03d8ea";
      context.fillRect(0, 610, 1200, 20);
      if (photo) {
        const cropWidth = Math.min(photo.naturalWidth, photo.naturalHeight * 0.82);
        const cropHeight = Math.min(photo.naturalHeight, photo.naturalWidth / 0.82);
        context.drawImage(
          photo,
          (photo.naturalWidth - cropWidth) / 2,
          (photo.naturalHeight - cropHeight) / 2,
          cropWidth,
          cropHeight,
          795,
          106,
          335,
          404,
        );
      }
      const maxWidth = photo ? 660 : 1040;
      context.fillStyle = "#ffe20b";
      context.font = "bold 37px system-ui";
      context.fillText("SAVERS HAVEN", 64, 105);
      context.fillStyle = "#ffffff";
      context.font = "bold 62px system-ui";
      const words = title.trim().split(/\s+/);
      const lines: string[] = [];
      let line = "";
      for (const word of words) {
        const candidate = line ? line + " " + word : word;
        if (line && context.measureText(candidate).width > maxWidth) {
          lines.push(line);
          line = word;
        } else line = candidate;
      }
      if (line) lines.push(line);
      const shown = lines.slice(0, 4);
      if (lines.length > 4) shown[3] = shown[3] + "…";
      shown.forEach((value, index) => context.fillText(value, 64, 205 + index * 70, maxWidth));
      context.fillStyle = "#03d8ea";
      context.font = "bold 30px system-ui";
      if (caption) context.fillText(caption, 64, 558, maxWidth);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Image unavailable");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `savers-haven-${slug}.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch {
      toast.error("Could not create the share graphic.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      disabled={busy}
      className="inline-flex min-h-10 items-center gap-2 rounded border border-ink/30 bg-paper px-3 py-2 text-sm font-bold underline"
      onClick={() => void download()}
    >
      <Download size={16} aria-hidden />
      {busy ? "Creating graphic…" : "Download share graphic"}
    </button>
  );
}
