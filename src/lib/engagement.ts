import { z } from "zod";

export const rankingSchema = z.object({
  days: z.number().int().min(1).max(90),
  minUpvotes: z.number().int().min(2).max(1000),
  hotRatio: z.number().min(0.5).max(1),
  voteWeight: z.number().min(1).max(20),
  commentWeight: z.number().min(0).max(5),
  saveWeight: z.number().min(0).max(5),
  viewWeight: z.number().min(0).max(1),
  excluded: z.array(z.uuid()).max(100),
});

export type RankingSettings = z.infer<typeof rankingSchema>;
export const defaultRanking: RankingSettings = {
  days: 7,
  minUpvotes: 2,
  hotRatio: 0.7,
  voteWeight: 5,
  commentWeight: 1,
  saveWeight: 1,
  viewWeight: 0.1,
  excluded: [],
};

export type RecentEngagement = {
  upvotes: number;
  downvotes: number;
  comments: number;
  saves: number;
  views: number;
};

export function scoreEngagement(
  activity: RecentEngagement,
  settings: RankingSettings,
  kind: "trending" | "hot",
) {
  const { upvotes, downvotes, comments, saves, views } = activity;
  if (upvotes < settings.minUpvotes) return 0;
  const ratio = upvotes / (upvotes + downvotes);
  if (kind === "hot" && ratio < settings.hotRatio) return 0;
  // Cap secondary activity so low-volume votes cannot dominate through views or discussion.
  const support = Math.min(
    upvotes,
    comments * settings.commentWeight + saves * settings.saveWeight + views * settings.viewWeight,
  );
  return (upvotes * settings.voteWeight + support) * ratio;
}
