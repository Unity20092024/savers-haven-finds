import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { communityPhotoMaxSize, isCommunityJpeg } from "./community-photo-image";

export const photoBucket = "community-photos";
const getAdmin = async () =>
  (await import("@/integrations/supabase/client.server")).getSupabaseAdmin();
const content = z.object({
  caption: z.string().trim().max(300),
  category: z.uuid().or(z.literal("")),
  policy: z.coerce.number().int().positive(),
});
const photoId = (input: unknown) => z.uuid().parse(input);

export const getCommunityPhotos = createServerFn({ method: "GET" })
  .validator((input) =>
    z
      .object({ id: z.uuid().optional(), limit: z.number().int().min(1).max(24).default(16) })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const db = await getAdmin();
    let query = db
      .from("photo_submissions")
      .select("id,caption,member_id,published_at,categories(name),photo_likes(count)")
      .eq("status", "approved")
      .order("featured", { ascending: false })
      .order("published_at", { ascending: false });
    if (data.id) query = query.eq("id", data.id);
    const [photos, terms, categories] = await Promise.all([
      query.limit(data.limit),
      db
        .from("photo_submission_terms")
        .select("version,body")
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle(),
      db.from("categories").select("id,name").order("name"),
    ]);
    if (photos.error?.code === "PGRST205")
      return { available: false, photos: [], terms: null, categories: [] };
    if (photos.error || terms.error || categories.error)
      throw new Error("Could not load community photos.");
    const users = [...new Set((photos.data ?? []).map((photo) => photo.member_id))];
    const [profilesRequest, counts] = await Promise.all([
      users.length
        ? db.from("member_profiles").select("id,display_name,username,avatar_path").in("id", users)
        : null,
      photos.data?.length
        ? db.rpc("get_photo_discussion_counts", { p_submissions: photos.data.map(({ id }) => id) })
        : null,
    ]);
    if (counts?.error && counts.error.code !== "PGRST202")
      throw new Error("Could not load photo discussion totals.");
    const authors = new Map(profilesRequest?.data?.map((profile) => [profile.id, profile]));
    const commentCounts = new Map(
      counts?.data?.map((row) => [row.submission_id, row.comment_count]),
    );
    return {
      available: true,
      terms: terms.data,
      categories: categories.data ?? [],
      photos: (photos.data ?? []).map((photo) => ({
        id: photo.id,
        caption: photo.caption,
        publishedAt: photo.published_at,
        topic: photo.categories?.name,
        likes: photo.photo_likes[0]?.count ?? 0,
        comments: commentCounts.get(photo.id) ?? 0,
        author: authors.get(photo.member_id)?.display_name ?? "Community member",
        username: authors.get(photo.member_id)?.username ?? null,
        avatar: authors.get(photo.member_id)?.avatar_path ?? null,
      })),
    };
  });

export const submitCommunityPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.instanceof(FormData).parse(input))
  .handler(async ({ context, data }) => {
    const fields = content.parse({
      caption: data.get("caption"),
      category: data.get("category"),
      policy: data.get("policy"),
    });
    if (data.get("consent") !== "accepted")
      throw new Error("Accept the photo submission terms first.");
    const photo = data.get("photo");
    if (
      !(photo instanceof File) ||
      photo.type !== "image/jpeg" ||
      photo.size > communityPhotoMaxSize
    )
      throw new Error("Choose a JPEG photo up to 2 MB.");
    const bytes = await photo.arrayBuffer();
    if (!isCommunityJpeg(new Uint8Array(bytes)))
      throw new Error("Choose a valid photo without image metadata.");
    const db = await getAdmin();
    const id = crypto.randomUUID();
    const path = id + ".jpg";
    const cutoff = new Date(Date.now() - 86_400_000).toISOString();
    const recent = await db
      .from("photo_submissions")
      .select("id", { count: "exact", head: true })
      .eq("member_id", context.userId)
      .gt("created_at", cutoff);
    if (recent.error || (recent.count ?? 0) >= 3)
      throw new Error("You can submit up to three photos per day.");
    const result = await db.storage
      .from(photoBucket)
      .upload(path, bytes, { contentType: "image/jpeg" });
    if (result.error) throw new Error("Could not upload the photo.");
    const registered = await db.rpc("register_photo_submission", {
      p_id: id,
      p_member: context.userId,
      p_category: fields.category || null,
      p_caption: fields.caption,
      p_policy: fields.policy,
    });
    if (registered.error) {
      // An indeterminate response can follow a successful database commit.
      const check = await db.from("photo_submissions").select("id").eq("id", id).maybeSingle();
      if (check.data) return id;
      if (!check.error) await db.storage.from(photoBucket).remove([path]);
      throw new Error(
        registered.error.code === "P0001"
          ? registered.error.message
          : "Could not submit the photo.",
      );
    }
    return id;
  });

export const getOwnCommunityPhotos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await getAdmin();
    const [photos, likes] = await Promise.all([
      db
        .from("photo_submissions")
        .select("id,caption,status,reason")
        .eq("member_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50),
      db.from("photo_likes").select("submission_id").eq("member_id", context.userId).limit(1000),
    ]);
    if (photos.error || likes.error) throw new Error("Could not load your photo activity.");
    return { photos: photos.data, likes: likes.data.map((like) => like.submission_id) };
  });

export const removeCommunityPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(photoId)
  .handler(async ({ context, data: id }) => {
    const db = await getAdmin();
    const { data, error } = await db
      .from("photo_submissions")
      .update({ status: "removed", featured: false })
      .eq("id", id)
      .eq("member_id", context.userId)
      .select("object_path")
      .maybeSingle();
    if (error || !data) throw new Error("Could not remove your photo.");
    await db.storage.from(photoBucket).remove([data.object_path]);
  });

export const setCommunityPhotoLike = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ id: z.uuid(), liked: z.boolean() }).parse(input))
  .handler(async ({ context, data }) => {
    const db = await getAdmin();
    const result = await db.rpc("set_photo_like", {
      p_id: data.id,
      p_member: context.userId,
      p_liked: data.liked,
    });
    if (result.error) throw new Error("Could not save your reaction.");
    return result.data;
  });

export const getCommunityPhotoQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: staff } = await context.supabase.rpc("can_moderate_community");
    if (!staff) throw new Error("Moderator access required.");
    const db = await getAdmin();
    const { data, error } = await db
      .from("photo_submissions")
      .select(
        "id,caption,created_at,status,featured,photo_submission_consent(policy_version,accepted_at)",
      )
      .in("status", ["pending", "approved", "rejected"])
      .order("created_at", { ascending: false })
      .limit(60);
    if (error?.code === "PGRST205") return { available: false, queue: [] };
    if (error) throw new Error("Photo moderation is unavailable.");
    return { available: true, queue: data };
  });

export const reviewCommunityPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({
        id: z.uuid(),
        action: z.enum(["approved", "rejected", "removed", "featured", "unfeatured"]),
        reason: z.string().trim().max(300),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { data: staff } = await context.supabase.rpc("can_moderate_community");
    if (!staff) throw new Error("Moderator access required.");
    const db = await getAdmin();
    const result = await db.rpc("review_photo_submission", {
      p_id: data.id,
      p_reviewer: context.userId,
      p_action: data.action,
      p_reason: data.reason,
    });
    if (result.error || !result.data)
      throw new Error(
        result.error?.code === "P0001" ? result.error.message : "The photo could not be updated.",
      );
  });

export const previewQueuedPhoto = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(photoId)
  .handler(async ({ context, data: id }) => {
    const { data: staff } = await context.supabase.rpc("can_moderate_community");
    if (!staff) throw new Error("Moderator access required.");
    const db = await getAdmin();
    const { data } = await db
      .from("photo_submissions")
      .select("object_path")
      .eq("id", id)
      .neq("status", "removed")
      .maybeSingle();
    if (!data) throw new Error("Photo unavailable.");
    const image = await db.storage.from(photoBucket).download(data.object_path);
    if (!image.data || image.error) throw new Error("Photo unavailable.");
    return new Uint8Array(await image.data.arrayBuffer());
  });
