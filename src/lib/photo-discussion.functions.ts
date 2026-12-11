import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const getAdmin = async () =>
  (await import("@/integrations/supabase/client.server")).getSupabaseAdmin();
const id = z.uuid();
const body = z.string().trim().min(1).max(1000);
const reason = z.string().trim().min(3).max(300);

export const getPhotoDiscussion = createServerFn({ method: "GET" })
  .validator((input) => id.parse(input))
  .handler(async ({ data: submission }) => {
    const db = await getAdmin();
    const { data: photo } = await db
      .from("photo_submissions")
      .select("id")
      .eq("id", submission)
      .eq("status", "approved")
      .maybeSingle();
    if (!photo) return { available: false, comments: [] };
    const { data: rows, error } = await db
      .from("photo_comments")
      .select("id,parent_id,body,member_id,created_at,edited_at")
      .eq("submission_id", submission)
      .eq("status", "visible")
      .order("created_at")
      .limit(250);
    if (error?.code === "PGRST205") return { available: false, comments: [] };
    if (error) throw new Error("Could not load comments.");
    const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "private, no-store");
    const token = /^Bearer ([^\s,]+)$/.exec(getRequest().headers.get("authorization") ?? "")?.[1];
    const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
    const users = [...new Set(rows.map((row) => row.member_id))];
    const [member, profiles] = await Promise.all([
      token ? createPublicServerSupabase(token).auth.getUser(token) : null,
      users.length
        ? db.from("member_profiles").select("id,display_name,avatar_path").in("id", users)
        : null,
    ]);
    const authors = new Map(profiles?.data?.map((profile) => [profile.id, profile]));
    const roots = new Set(rows.filter(({ parent_id }) => !parent_id).map(({ id }) => id));
    return {
      available: true,
      comments: rows
        .filter(({ parent_id }) => !parent_id || roots.has(parent_id))
        .map((row) => ({
          id: row.id,
          parent: row.parent_id,
          body: row.body,
          createdAt: row.created_at,
          editedAt: row.edited_at,
          editable: member?.data.user?.id === row.member_id,
          author: authors.get(row.member_id)?.display_name ?? "Community member",
          avatar: authors.get(row.member_id)?.avatar_path ?? null,
        })),
    };
  });

export const postPhotoComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ photo: id, parent: id.optional(), body }).parse(input))
  .handler(async ({ context, data }) => {
    const db = await getAdmin();
    const result = await db.rpc("write_photo_comment", {
      p_photo: data.photo,
      p_member: context.userId,
      p_body: data.body,
      ...(data.parent ? { p_parent: data.parent } : {}),
    });
    if (result.error)
      throw new Error(
        result.error.code === "P0001" ? result.error.message : "Could not post your comment.",
      );
  });

export const changePhotoComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ comment: id, body: body.optional() }).parse(input))
  .handler(async ({ context, data }) => {
    const db = await getAdmin();
    const result = await db.rpc("change_photo_comment", {
      p_comment: data.comment,
      p_member: context.userId,
      ...(data.body ? { p_body: data.body } : {}),
    });
    if (result.error || !result.data)
      throw new Error("You can only change your own visible comments.");
  });

export const reportPhotoContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ photo: id, comment: id.optional(), reason }).parse(input))
  .handler(async ({ context, data }) => {
    const db = await getAdmin();
    const result = await db.rpc("report_photo_content", {
      p_photo: data.photo,
      p_member: context.userId,
      p_reason: data.reason,
      ...(data.comment ? { p_comment: data.comment } : {}),
    });
    if (result.error)
      throw new Error(
        result.error.code === "P0001" ? result.error.message : "Could not submit a report.",
      );
  });

export const getPhotoReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: staff } = await context.supabase.rpc("can_moderate_community");
    if (!staff) throw new Error("Moderator access required.");
    const db = await getAdmin();
    const { data, error } = await db
      .from("photo_reports")
      .select(
        "id,submission_id,comment_id,reason,created_at,photo_comments(body,status),photo_submissions(caption,status)",
      )
      .eq("status", "open")
      .order("created_at")
      .limit(60);
    if (error?.code === "PGRST205") return [];
    if (error) throw new Error("Could not load reports.");
    return data;
  });

export const resolvePhotoReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ report: id, action: z.enum(["dismiss", "hide"]) }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: staff } = await context.supabase.rpc("can_moderate_community");
    if (!staff) throw new Error("Moderator access required.");
    const db = await getAdmin();
    const result = await db.rpc("resolve_photo_report", {
      p_report: data.report,
      p_moderator: context.userId,
      p_action: data.action,
    });
    if (result.error || !result.data) throw new Error("The report could not be updated.");
  });

export const getPhotoPolicyHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!admin) return { authorized: false, versions: [] };
    const db = await getAdmin();
    const { data, error } = await db
      .from("photo_submission_terms")
      .select("version,body,created_at")
      .order("version", { ascending: false })
      .limit(50);
    if (error) throw new Error("Could not load photo policy history.");
    return { authorized: true, versions: data };
  });

export const publishPhotoPolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.string().trim().min(40).max(4000).parse(input))
  .handler(async ({ context, data }) => {
    const db = await getAdmin();
    const result = await db.rpc("publish_photo_terms", { p_admin: context.userId, p_body: data });
    if (result.error)
      throw new Error(
        result.error.code === "P0001" ? result.error.message : "Could not publish the policy.",
      );
    return result.data;
  });

export const getPublicPhotoPolicy = createServerFn({ method: "GET" }).handler(async () => {
  const { createPublicServerSupabase } = await import("@/integrations/supabase/client.server");
  const { data, error } = await createPublicServerSupabase()
    .from("photo_submission_terms")
    .select("version,body,created_at")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error && error.code !== "PGRST205")
    throw new Error("Could not load the photo privacy policy.");
  return data;
});
