import { useQuery } from "@tanstack/react-query";
import { listPublishedActivities } from "@/lib/community-activities.functions";
import { activityLabels } from "@/lib/community-matchups";

export function ArticleActivityPicker({
  activityId,
  onChange,
}: {
  activityId: string;
  onChange: (id: string) => void;
}) {
  const query = useQuery({
    queryKey: ["published-activity-picker"],
    queryFn: () => listPublishedActivities(),
    staleTime: 15_000,
  });
  const selected = query.data?.some(({ id }) => id === activityId);
  return (
    <div className="space-y-2">
      <label className="block font-bold">
        Published community activity
        <select
          className="mt-1 block w-full min-w-0 rounded border border-ink bg-paper p-2"
          value={activityId}
          onChange={(event) => onChange(event.target.value)}
          required
        >
          <option value="">Choose a published activity</option>
          {activityId && !selected && <option value={activityId}>Saved activity</option>}
          {query.data?.map((activity) => (
            <option key={activity.id} value={activity.id}>
              {activity.title} · {activityLabels[activity.kind] ?? activity.kind}
            </option>
          ))}
        </select>
      </label>
      {query.isPending && <p role="status">Loading activities…</p>}
      {query.isError && <p role="alert">Published activities could not be loaded.</p>}
      {query.data?.length === 0 && <p>No published activities are available.</p>}
      <p className="text-sm">
        Votes and responses use the same activity record as the community page.
      </p>
    </div>
  );
}
