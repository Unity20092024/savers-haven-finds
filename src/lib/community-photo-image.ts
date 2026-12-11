export const communityPhotoMaxSize = 2 * 1024 * 1024;

// Accept the stripped, single-frame baseline JPEG produced by the submission canvas.
export function isCommunityJpeg(data: Uint8Array) {
  if (data.length < 32 || data.length > communityPhotoMaxSize || data[0] !== 255 || data[1] !== 216)
    return false;
  const short = (offset: number) => data[offset]! * 256 + data[offset + 1]!;
  let offset = 2;
  let hasFrame = false;
  while (offset + 4 < data.length && data[offset] === 255) {
    const marker = data[offset + 1];
    const size = short(offset + 2);
    if (size < 2 || offset + 2 + size >= data.length) return false;
    if (marker === 192) {
      if (hasFrame || size < 8 || data[offset + 4] !== 8) return false;
      const height = short(offset + 5);
      const width = short(offset + 7);
      if (width < 1 || height < 1 || width > 1600 || height > 1600) return false;
      hasFrame = true;
    } else if (marker === 218) {
      if (!hasFrame) return false;
      for (let scan = offset + 2 + size; scan + 1 < data.length; scan++) {
        if (data[scan] !== 255) continue;
        const code = data[++scan]!;
        if (code === 217) return scan === data.length - 1;
        if (code !== 0 && (code < 208 || code > 215)) return false;
      }
      return false;
    } else if (marker === 224) {
      // Retain only the canonical JFIF header. APP1/EXIF, XMP and comments fail validation.
      if (size !== 16 || data.slice(offset + 4, offset + 9).join() !== "74,70,73,70,0")
        return false;
    } else if (marker !== 219 && marker !== 196 && marker !== 221) {
      return false;
    }
    offset += 2 + size;
  }
  return false;
}

export async function prepareCommunityPhoto(file: File) {
  if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024)
    throw new Error("Choose an image under 20 MB.");
  const picture = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 1280 / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * ratio));
    canvas.height = Math.max(1, Math.round(picture.height * ratio));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("This browser could not prepare the photo.");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    if (!photo || photo.size > communityPhotoMaxSize) throw new Error("Choose a smaller photo.");
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const clean = new Uint8Array(bytes.length);
    clean.set(bytes.subarray(0, 2));
    let written = 2;
    for (let offset = 2; offset + 4 < bytes.length;) {
      if (bytes[offset] !== 255) break;
      const marker = bytes[offset + 1]!;
      const size = bytes[offset + 2]! * 256 + bytes[offset + 3]!;
      const end = offset + 2 + size;
      if (size < 2 || end >= bytes.length) break;
      if (marker === 218) {
        clean.set(bytes.subarray(offset), written);
        written += bytes.length - offset;
        break;
      }
      // The encoder can add ICC or other application headers even after rendering the image.
      if ((marker < 224 || marker > 239) && marker !== 254) {
        clean.set(bytes.subarray(offset, end), written);
        written += end - offset;
      }
      offset = end;
    }
    const safe = clean.slice(0, written);
    if (!isCommunityJpeg(safe))
      throw new Error("This browser could not prepare a metadata-free photo.");
    return new Blob([safe], { type: "image/jpeg" });
  } finally {
    picture.close();
  }
}

/** Keep small files and formats that may contain animation or transparency in their original form. */
export async function optimizeCatalogImage(file: File): Promise<Blob> {
  if (file.type !== "image/jpeg" || file.size < 500 * 1024) return file;
  try {
    const optimized = await prepareCommunityPhoto(file);
    return optimized.size < file.size ? optimized : file;
  } catch {
    return file;
  }
}
