import { z } from "zod";
import { TriviaPlayer } from "@/components/community/TriviaPlayer";
import { triviaQuestions } from "@/lib/community-trivia";
import { ActivityEntry, MatchupChoices } from "@/components/community/ActivityParticipation";
import { activityLabels, activityStatusLabels } from "@/lib/community-matchups";
import { SharingActions } from "@/components/storefront/SharingActions";
import { searchCopy, socialCopy, socialHead, socialMetadataSchema } from "@/lib/social-metadata";
import { PageAdvertising } from "@/components/storefront/AdPlacement";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { supabase } from "@/integrations/supabase/client";
import { readRows, useMemberId } from "@/lib/community";
import { loadCommunityActivities } from "@/lib/community-activities.functions";

export const Route = createFileRoute("/community")({
  validateSearch: z.object({
    activity: z.uuid().optional().catch(undefined),
    story: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{0,139}$/)
      .optional()
      .catch(undefined),
  }),
  staleTime: 15_000,
  loaderDeps: ({ search }) => ({ activity: search.activity, story: search.story }),
  loader: async ({ deps }) => {
    const data = await loadCommunityActivities({ data: deps });
    if ((deps.activity || deps.story) && !data.activities.length) throw notFound();
    return data;
  },
  head: ({ loaderData, match }) => {
    const activity =
      match.loaderDeps?.activity || match.loaderDeps?.story ? loaderData?.activities[0] : undefined;
    if (activity && loaderData?.available) {
      const settings = socialMetadataSchema.safeParse(activity.social_metadata).data;
      const social = socialCopy(
        activity.title,
        activity.prompt,
        activity.option_images?.find(Boolean) ?? "",
        settings,
      );
      const search = searchCopy(activity.title + " — Savers Haven", activity.prompt, settings);
      const meta = socialHead({
        ...social,
        settings,
        origin: loaderData.origin,
        path: activity.seo_slug
          ? `/community?story=${activity.seo_slug}`
          : `/community?activity=${activity.id}`,
        type: "website",
        imageAlt: activity.title,
      });
      return {
        ...meta,
        meta: [
          { title: search.title },
          { name: "description", content: search.description },
          ...meta.meta,
        ],
      };
    }
    return {
      meta: [
        { title: "Community — Savers Haven" },
        {
          name: "description",
          content:
            "Vote in polls, try quizzes, and join Savers Haven discussions and product challenges.",
        },
      ],
    };
  },
  component: CommunityPage,
});
const badge = (points: number) =>
  points >= 50 ? "Community Champion" : points >= 15 ? "Community Regular" : "Curious Saver";

function CommunityPage() {
  const data = Route.useLoaderData();
  const { activity, story } = Route.useSearch();
  const selected = activity ?? (story ? data.activities[0]?.id : undefined);
  const [now] = useState(Date.now);
  const member = useMemberId();
  const router = useRouter();
  const own = useQuery({
    queryKey: ["community-participation", member, selected],
    enabled: !!member && data.available,
    queryFn: async () => {
      if (!member) return { entries: [], optedIn: false };
      const entriesQuery = supabase
        .from("community_entries")
        .select("activity_id,status,points")
        .eq("member_id", member);
      const [entries, setting] = await Promise.all([
        selected
          ? entriesQuery.eq("activity_id", selected)
          : entriesQuery.order("created_at", { ascending: false }).limit(200),
        supabase
          .from("community_ranking_preferences")
          .select("opted_in")
          .eq("member_id", member)
          .limit(1),
      ]);
      return { entries: readRows(entries), optedIn: readRows(setting)[0]?.opted_in ?? false };
    },
  });
  const [notice, setNotice] = useState("");
  if (!data.available)
    return (
      <StorefrontPage title="Community">
        <p>Community activities are coming soon.</p>
      </StorefrontPage>
    );
  return (
    <StorefrontPage title={selected ? (data.activities[0]?.title ?? "Community") : "Community"}>
      <nav aria-label="Community links" className="flex flex-wrap gap-x-5 gap-y-2">
        {selected && (
          <Link to="/community" className="font-bold underline">
            All community activities
          </Link>
        )}
        <Link
          to="/show-yo-stuff"
          search={{ photo: undefined, post: undefined }}
          className="font-bold underline"
        >
          Show Yo Stuff photo gallery
        </Link>
      </nav>
      <PageAdvertising location="community" />
      {!selected && (
        <p className="max-w-prose text-lg">
          Vote in polls, test your knowledge, or share an idea with other Savers Haven members.
        </p>
      )}
      {!member && (
        <Link
          className="font-bold underline"
          to="/auth"
          search={{ next: selected ? `/community?activity=${selected}` : "/community" }}
        >
          Sign in to participate
        </Link>
      )}
      {own.isError && (
        <p role="alert">Your participation could not be loaded. Refresh to try again.</p>
      )}
      {!data.activities.length && <p>No activities are published yet.</p>}
      <div className={selected ? "mx-auto w-full max-w-3xl" : "grid gap-4 lg:grid-cols-2"}>
        {data.activities.map((activity) => {
          const past = member
            ? own.data?.entries.find((entry) => entry.activity_id === activity.id)
            : null;
          const items = data.rollup.filter((row) => row.activity_id === activity.id);
          const trivia = activity.trivia_questions
            ? triviaQuestions.parse(activity.trivia_questions)
            : undefined;
          const matchup = activity.poll_format === "versus" || activity.poll_format === "love-hate";
          const closed = activity.closes_at !== null && Date.parse(activity.closes_at) <= now;
          const canVote = !!member && own.isSuccess && !past && !closed;
          const votes = activity.options.map(
            (_, index) => items.find((row) => row.choice === index + 1)?.votes ?? 0,
          );
          return (
            <article
              key={activity.id}
              className="min-w-0 space-y-3 rounded-xl border-2 border-ink bg-paper p-4 sm:p-5"
            >
              <p className="inline-flex bg-brand-yellow px-2 py-1 text-sm font-bold uppercase">
                {activityLabels[trivia ? "trivia" : (activity.poll_format ?? activity.kind)] ??
                  activity.kind}
              </p>
              {!selected && (
                <h2 className="wrap-anywhere font-display text-xl">
                  <Link to="/community" search={{ activity: activity.id }} className="underline">
                    {activity.title}
                  </Link>
                </h2>
              )}
              <p className="whitespace-pre-wrap wrap-anywhere">{activity.prompt}</p>
              {activity.closes_at && (
                <p className="text-sm">
                  Closes{" "}
                  <time dateTime={activity.closes_at}>
                    {new Date(activity.closes_at).toISOString().slice(0, 16).replace("T", " ")} UTC
                  </time>
                </p>
              )}
              {activity.kind === "poll" && !matchup && (
                <ul className="space-y-2" aria-label="Poll results">
                  {activity.options.map((option, index) => (
                    <li
                      key={option}
                      className="flex justify-between gap-3 border-b border-ink/20 pb-2"
                    >
                      <span className="wrap-anywhere">{option}</span>
                      <span className="shrink-0 font-bold">
                        {items.find((row) => row.choice === index + 1)?.votes ?? 0} votes
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {activity.kind === "discussion" && (
                <ul className="space-y-3" aria-label="Approved replies">
                  {items.map((row, index) => (
                    <li key={index} className="rounded bg-white p-3">
                      <strong>{row.display_name}</strong>
                      <p className="whitespace-pre-wrap wrap-anywhere">{row.response}</p>
                    </li>
                  ))}
                </ul>
              )}
              {matchup && !canVote && <MatchupChoices activity={activity} votes={votes} />}
              {closed && <p className="font-bold">This activity is closed.</p>}
              {trivia ? (
                selected && member && own.isSuccess ? (
                  <TriviaPlayer
                    key={member}
                    activityId={activity.id}
                    memberId={member}
                    questions={trivia}
                    attempted={!!past}
                    closed={closed}
                    onDone={() => own.refetch()}
                  />
                ) : (
                  <p className="text-sm font-bold">{trivia.length} questions</p>
                )
              ) : past ? (
                <p role="status" className="font-bold">
                  {activityStatusLabels[past.status] ?? past.status}
                </p>
              ) : (
                canVote && (
                  <ActivityEntry
                    id={activity.id}
                    options={activity.options}
                    kind={activity.kind}
                    choices={
                      matchup ? (
                        <MatchupChoices activity={activity} votes={votes} interactive />
                      ) : undefined
                    }
                    onDone={async () => {
                      await Promise.all([own.refetch(), router.invalidate()]);
                    }}
                  />
                )
              )}
              {selected && (
                <SharingActions
                  url={new URL(`/community?activity=${activity.id}`, data.origin).href}
                  title={activity.title}
                />
              )}
            </article>
          );
        })}
      </div>
      {!selected && (
        <section className="space-y-3 rounded-xl border-2 border-ink bg-brand-cyan/20 p-4">
          <h2 className="font-display text-xl">Community leaderboard</h2>
          <p>
            A correct single-question answer or a perfect trivia score earns 5 points. Approved
            challenges earn 15 points. Rankings show members with a profile who choose to appear.
          </p>
          {!data.leaderboard.length && <p>No members are listed yet.</p>}
          <ol className="list-decimal space-y-1 pl-6">
            {data.leaderboard.map((row) => (
              <li key={row.username}>
                <span className="font-bold">{row.display_name}</span> · {row.points} points ·{" "}
                {badge(row.points)}
              </li>
            ))}
          </ol>
          {!!member && own.data && (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={own.data.optedIn}
                onChange={async (event) => {
                  const result = await supabase
                    .from("community_ranking_preferences")
                    .upsert({ opted_in: event.target.checked });
                  setNotice(
                    result.error
                      ? "Could not save your preference."
                      : "Leaderboard preference saved.",
                  );
                  if (!result.error) await Promise.all([own.refetch(), router.invalidate()]);
                }}
              />{" "}
              Show my profile on the leaderboard
            </label>
          )}
          {notice && <p role="status">{notice}</p>}
        </section>
      )}
    </StorefrontPage>
  );
}
