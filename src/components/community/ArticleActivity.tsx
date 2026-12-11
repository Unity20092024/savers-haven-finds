import { useQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { ActivityEntry, MatchupChoices } from "./ActivityParticipation";
import { TriviaPlayer } from "./TriviaPlayer";
import { loadCommunityActivities } from "@/lib/community-activities.functions";
import { activityLabels, activityStatusLabels } from "@/lib/community-matchups";
import { triviaQuestions } from "@/lib/community-trivia";
import { readRows, useMemberId } from "@/lib/community";
import { supabase } from "@/integrations/supabase/client";

export function ArticleActivity({
  id,
  slug,
  preview,
}: {
  id: string;
  slug: string;
  preview: boolean;
}) {
  const member = useMemberId();
  const router = useRouter();
  const activityQuery = useQuery({
    queryKey: ["article-activity", id],
    queryFn: () => loadCommunityActivities({ data: { activity: id } }),
    enabled: Boolean(id),
  });
  const activity = activityQuery.data?.activities[0];
  const entry = useQuery({
    queryKey: ["article-activity-entry", id, member],
    enabled: Boolean(activity && member && !preview),
    queryFn: async () => {
      if (!member) return null;
      const result = await supabase
        .from("community_entries")
        .select("status")
        .eq("member_id", member)
        .eq("activity_id", id)
        .limit(1);
      return readRows(result)[0] ?? null;
    },
  });
  if (!activity) {
    if (activityQuery.isError)
      return <p role="status">The community activity could not be loaded.</p>;
    if (preview)
      return (
        <p className="border border-dashed p-3">
          Choose a published community activity to preview it.
        </p>
      );
    return null;
  }
  const closed = activity.closes_at !== null && Date.parse(activity.closes_at) <= Date.now();
  const parsedTrivia = triviaQuestions.safeParse(activity.trivia_questions);
  const kind = parsedTrivia.success ? "trivia" : (activity.poll_format ?? activity.kind);
  const votes = activity.options.map(
    (_, index) => activityQuery.data?.rollup.find((row) => row.choice === index + 1)?.votes ?? 0,
  );
  const matchup = kind === "versus" || kind === "love-hate";
  const mayEnter = !!member && entry.isSuccess && !entry.data && !closed;
  const afterEntry = async () => {
    await Promise.all([activityQuery.refetch(), entry.refetch(), router.invalidate()]);
  };

  return (
    <section
      aria-label={activity.title}
      className="min-w-0 space-y-3 border-2 border-ink bg-paper p-4"
    >
      <p className="inline-flex bg-brand-yellow px-2 py-1 text-sm font-bold">
        {activityLabels[kind] ?? activity.kind}
      </p>
      <h2 className="wrap-anywhere font-display text-xl">{activity.title}</h2>
      <p className="wrap-anywhere whitespace-pre-wrap">{activity.prompt}</p>
      {preview ? (
        <p className="text-sm">Preview only. Members can participate in the published article.</p>
      ) : (
        <>
          {closed && <p className="font-bold">This activity is closed.</p>}
          {activity.kind === "poll" &&
            (matchup ? (
              !mayEnter && <MatchupChoices activity={activity} votes={votes} />
            ) : (
              <ul aria-label="Poll results" className="space-y-1">
                {activity.options.map((option, index) => (
                  <li className="wrap-anywhere" key={option}>
                    {option} · {votes[index] ?? 0} {votes[index] === 1 ? "vote" : "votes"}
                  </li>
                ))}
              </ul>
            ))}
          {!member && !closed && (
            <Link
              to="/auth"
              search={{ next: `/articles/${slug}` }}
              className="block font-bold underline"
            >
              Sign in to participate
            </Link>
          )}
          {entry.isError && <p role="status">Your participation could not be loaded.</p>}
          {parsedTrivia.success && member && entry.isSuccess ? (
            <TriviaPlayer
              key={member}
              activityId={id}
              memberId={member}
              questions={parsedTrivia.data}
              attempted={!!entry.data}
              closed={closed}
              onDone={afterEntry}
            />
          ) : entry.data ? (
            <p role="status" className="font-bold">
              {activityStatusLabels[entry.data.status] ?? entry.data.status}
            </p>
          ) : (
            mayEnter && (
              <ActivityEntry
                id={id}
                kind={activity.kind}
                options={activity.options}
                onDone={afterEntry}
                choices={
                  matchup ? (
                    <MatchupChoices activity={activity} votes={votes} interactive />
                  ) : undefined
                }
              />
            )
          )}
          <Link to="/community" search={{ activity: id }} className="block font-bold underline">
            Open community activity
          </Link>
        </>
      )}
    </section>
  );
}
