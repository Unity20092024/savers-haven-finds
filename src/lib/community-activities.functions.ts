import { adminPage, likeContains } from "./admin-pagination";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { activityKinds, matchupImage, voteReactions } from "./community-matchups";

import { triviaAnswers, triviaDraft, triviaKeys, triviaResult } from "./community-trivia";

const kind = z.enum(activityKinds);
const activityInput = z.object({
  kind,
  title: z.string().trim().min(3).max(100),
  prompt: z.string().trim().min(4).max(1200),
  options: z.array(z.string().trim().min(1).max(120)).max(6),
  id: z.uuid().optional(),
  images: z.tuple([matchupImage, matchupImage]).optional(),
  questions: triviaDraft.optional(),
  correct: z.number().int().min(1).max(6).optional(),
  closesAt: z.iso.datetime().optional(),
});
const entryInput = z.object({
  activityId: z.uuid(),
  choice: z.number().int().min(1).max(6).optional(),
  response: z.string().trim().min(3).max(1000).optional(),
});
const getAdmin = async () =>
  (await import("@/integrations/supabase/client.server")).getSupabaseAdmin();

export const loadCommunityActivities = createServerFn({ method: "GET" })
  .validator((input) =>
    z
      .object({
        activity: z.uuid().optional(),
        story: z
          .string()
          .regex(/^[a-z0-9][a-z0-9-]{0,139}$/)
          .optional(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    const db = await getAdmin();
    const query = db.from("community_activities").select("*").eq("published", true);
    if (data.activity) query.eq("id", data.activity);
    else if (data.story) query.eq("seo_slug", data.story);
    const { data: activities, error } = await query
      .order("created_at", { ascending: false })
      .limit(24);
    if (
      error?.code === "PGRST205" ||
      error?.code === "42P01" ||
      (data.story && error?.code === "42703")
    )
      return { available: false as const, activities: [], rollup: [], leaderboard: [] };
    if (error) throw new Error("Could not load community activities.");
    const [rollup, leaderboard] = await Promise.all([
      activities.length
        ? db
            .rpc("community_activity_rollup")
            .in(
              "activity_id",
              activities.map((a) => a.id),
            )
            .limit(240)
        : { data: [], error: null },
      data.activity || data.story ? { data: [], error: null } : db.rpc("community_leaderboard"),
    ]);
    if (rollup.error || leaderboard.error)
      throw new Error("Could not load community activity results.");
    return {
      available: true as const,
      activities,
      origin: new URL((await import("@tanstack/react-start/server")).getRequest().url).origin,
      rollup: rollup.data ?? [],
      leaderboard: leaderboard.data ?? [],
    };
  });

export const enterCommunityActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => entryInput.parse(input))
  .handler(async ({ context, data }) => {
    const db = await getAdmin();
    const { data: status, error } = await db.rpc("enter_community_activity", {
      p_activity: data.activityId,
      p_member: context.userId,
      ...(data.choice === undefined ? {} : { p_choice: data.choice }),
      ...(data.response === undefined ? {} : { p_response: data.response }),
    });
    if (error)
      throw new Error(
        error.code === "P0001" ? error.message : "Could not record your participation.",
      );
    return status;
  });

export const loadCommunityStaff = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => adminPage.parse(input ?? {}))
  .handler(async ({ context, data }) => {
    const [staff, admin] = await Promise.all([
      context.supabase.rpc("can_moderate_community"),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    if (!staff.data && !admin.data) return { authorized: false as const };
    const db = await getAdmin();
    let activityPage = db.from("community_activities").select("*", { count: "exact" });
    if (data.q) activityPage = activityPage.ilike("title", likeContains(data.q));
    const column = data.sort === "title" ? "title" : "created_at";
    const start = (data.page - 1) * data.size;
    const [activities, pending, matchups, trivia] = await Promise.all([
      activityPage
        .order(column, { ascending: data.sort !== "default" })
        .order("id")
        .range(start, start + data.size - 1),
      db
        .from("community_entries")
        .select("id,activity_id,response,created_at")
        .eq("status", "pending")
        .order("created_at")
        .limit(50),
      db.from("community_activities").select("poll_format").limit(0),
      db.from("community_activities").select("trivia_questions").limit(0),
    ]);
    if (activities.error || pending.error) throw new Error("Community review is unavailable.");
    return {
      authorized: true as const,
      admin: !!admin.data,
      matchups: !matchups.error,
      trivia: !trivia.error,
      activities: activities.data,
      activityTotal: activities.count ?? 0,
      pending: pending.data,
    };
  });

export const createCommunityActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => activityInput.parse(input))
  .handler(async ({ context, data }) => {
    const role = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!role.data) throw new Error("Administrator access required.");
    const db = await getAdmin();
    if (data.kind === "versus" || data.kind === "love-hate") {
      const result = await db.rpc("save_community_matchup", {
        p_format: data.kind,
        p_title: data.title,
        p_prompt: data.prompt,
        p_options: data.kind === "love-hate" ? [...voteReactions] : data.options,
        p_images: data.images ?? ["", ""],
        ...(data.id ? { p_id: data.id } : {}),
        ...(data.closesAt ? { p_closes_at: data.closesAt } : {}),
      });
      if (result.error)
        throw new Error(
          result.error.code === "P0001"
            ? result.error.message
            : result.error.code === "PGRST202"
              ? "Matchup editors require the community poll formats migration."
              : "Could not save the matchup.",
        );
      return result.data;
    }
    if (data.kind === "trivia") {
      if (!data.questions) throw new Error("Add at least two questions.");
      const result = await db.rpc("save_community_trivia", {
        p_title: data.title,
        p_prompt: data.prompt,
        p_questions: data.questions,
        ...(data.id ? { p_id: data.id } : {}),
        ...(data.closesAt ? { p_closes_at: data.closesAt } : {}),
      });
      if (result.error)
        throw new Error(
          result.error.code === "P0001"
            ? result.error.message
            : result.error.code === "PGRST202"
              ? "Trivia requires the database migration."
              : "Could not save trivia.",
        );
      return result.data;
    }
    if (data.id) throw new Error("This draft type cannot be edited here.");

    if (
      (data.kind === "poll" || data.kind === "quiz") !== data.options.length >= 2 ||
      ((data.kind === "challenge" || data.kind === "discussion") && data.options.length !== 0)
    )
      throw new Error("Choose two to six options for a poll or quiz.");
    const result = await db.rpc("create_community_activity", {
      p_kind: data.kind,
      p_title: data.title,
      p_prompt: data.prompt,
      p_options: data.options,
      ...(data.kind === "quiz" && data.correct !== undefined
        ? { p_correct_option: data.correct }
        : {}),
      ...(data.closesAt ? { p_closes_at: data.closesAt } : {}),
    });
    if (result.error)
      throw new Error(
        result.error.code === "P0001" ? result.error.message : "Could not create the draft.",
      );
    return result.data;
  });

export const setCommunityPublished = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ id: z.uuid(), published: z.boolean() }).parse(input))
  .handler(async ({ context, data }) => {
    const role = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!role.data) throw new Error("Administrator access required.");
    const db = await getAdmin();
    const result = await db
      .from("community_activities")
      .update({ published: data.published })
      .eq("id", data.id)
      .select("id")
      .single();
    if (result.error) throw new Error("Could not change publication.");
  });

export const reviewCommunityEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ id: z.uuid(), approve: z.boolean() }).parse(input))
  .handler(async ({ context, data }) => {
    const role = await context.supabase.rpc("can_moderate_community");
    if (!role.data) throw new Error("Moderator access required.");
    const db = await getAdmin();
    const result = await db.rpc("review_community_entry", {
      p_entry: data.id,
      p_reviewer: context.userId,
      p_approve: data.approve,
    });
    if (result.error || !result.data)
      throw new Error("The response is unavailable or belongs to your account.");
  });

export const loadTriviaDraftKeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.uuid().parse(input))
  .handler(async ({ context, data }) => {
    (await import("@tanstack/react-start/server")).setResponseHeader(
      "Cache-Control",
      "private, no-store",
    );
    const role = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!role.data) throw new Error("Administrator access required.");
    const { data: keys, error } = await (
      await getAdmin()
    ).rpc("read_community_trivia_keys", { p_activity: data });
    if (error || !keys) throw new Error("Could not load the trivia answer key.");
    return triviaKeys.parse(keys);
  });

export const submitCommunityTrivia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ activityId: z.uuid(), answers: triviaAnswers }).parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await (
      await getAdmin()
    ).rpc("submit_community_trivia", {
      p_activity: data.activityId,
      p_member: context.userId,
      p_answers: data.answers,
    });
    if (error)
      throw new Error(error.code === "P0001" ? error.message : "Could not record your answers.");
    return null;
  });

export const loadCommunityTriviaResult = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.uuid().parse(input))
  .handler(async ({ context, data }) => {
    (await import("@tanstack/react-start/server")).setResponseHeader(
      "Cache-Control",
      "private, no-store",
    );
    const { data: result, error } = await (
      await getAdmin()
    ).rpc("read_community_trivia_result", {
      p_activity: data,
      p_member: context.userId,
    });
    if (error) throw new Error("Could not load your result.");
    return result === null ? null : triviaResult.parse(result);
  });

export const listPublishedActivities = createServerFn({ method: "GET" }).handler(async () => {
  const db = await getAdmin();
  const { data, error } = await db
    .from("community_activities")
    .select("id,title,kind")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error?.code === "PGRST205" || error?.code === "42P01") return [];
  if (error) throw new Error("Could not load published activities.");
  return data;
});
