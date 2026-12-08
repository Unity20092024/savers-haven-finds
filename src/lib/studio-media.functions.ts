import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { communityPhotoMaxSize, isCommunityJpeg } from "./community-photo-image";

export const uploadStudioMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.instanceof(FormData).parse(input))
  .handler(async ({ context, data }) => {
    const allowed = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (allowed.error || !allowed.data) throw new Error("Administrator access required.");
    const photo = data.get("photo");
    if (
      !(photo instanceof File) ||
      photo.type !== "image/jpeg" ||
      photo.size > communityPhotoMaxSize
    )
      throw new Error("Choose a prepared JPEG under 2 MB.");
    const bytes = new Uint8Array(await photo.arrayBuffer());
    if (!isCommunityJpeg(bytes)) throw new Error("The image could not be validated.");
    const path = `products/article-media/${crypto.randomUUID()}.jpg`;
    const bucket = context.supabase.storage.from("product-images");
    const upload = await bucket.upload(path, bytes, { contentType: "image/jpeg", upsert: false });
    if (upload.error) throw new Error("Could not upload the image.");
    const signed = await bucket.createSignedUrl(path, 900);
    return { reference: `storage:${path}`, preview: signed.data?.signedUrl ?? "" };
  });
