import { useState } from "react";
import { prepareCommunityPhoto } from "@/lib/community-photo-image";
import { uploadStudioMedia } from "@/lib/studio-media.functions";

export function StudioImageUpload({
  label,
  onUpload,
}: {
  label: string;
  onUpload: (reference: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  async function upload(file: File) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const photo = await prepareCommunityPhoto(file);
      const body = new FormData();
      body.append("photo", photo, "studio.jpg");
      const saved = await uploadStudioMedia({ data: body });
      setPreview(saved.preview);
      onUpload(saved.reference);
      setNotice("Image uploaded.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="min-w-0 max-w-full space-y-2"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        event.stopPropagation();
        const file = event.dataTransfer.files[0];
        if (file) void upload(file);
      }}
    >
      <label className="block">
        {label}
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          className="block w-full min-w-0 max-w-full text-sm"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      {busy && <p role="status">Preparing and uploading image…</p>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {preview && (
        <img
          className="max-h-32 max-w-full object-contain"
          src={preview}
          alt="Uploaded image preview"
        />
      )}
    </div>
  );
}
