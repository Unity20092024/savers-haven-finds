import { PhotoDiscussionModeration } from "@/components/admin/PhotoDiscussionModeration";
import { CommunityPhotoQueue } from "@/components/admin/CommunityPhotoQueue";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { readRows, saveCommunityChange, useMemberId } from "@/lib/community";

export const Route = createFileRoute("/_authenticated/moderation")({
  head: () => ({
    meta: [
      { title: "Community Moderation — Savers Haven" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Moderation,
});

const panel = "min-w-0 space-y-4 rounded-lg border border-ink/20 bg-white p-4 sm:p-6";
const row = "space-y-2 border-t border-ink/20 pt-3";

function Moderation() {
  const memberId = useMemberId();
  const role = useQuery({
    queryKey: ["community-moderator", memberId],
    enabled: !!memberId,
    queryFn: async () => readRows(await supabase.rpc("can_moderate_community")),
  });
  const queue = useQuery({
    queryKey: ["community-queue", memberId],
    enabled: !!memberId && role.data === true,
    queryFn: async () => {
      const results = await Promise.all([
        supabase
          .from("comment_reports")
          .select("id,comment_id,reason,product_comments(id,body,status,products(slug))")
          .eq("status", "open")
          .order("created_at")
          .limit(50),
        supabase
          .from("deal_submissions")
          .select("id,title,url,note")
          .eq("status", "pending")
          .order("created_at")
          .limit(50),
        supabase
          .from("product_comments")
          .select("id,body,status,products(slug)")
          .in("status", ["visible", "hidden"])
          .order("created_at", { ascending: false })
          .limit(40),
      ]);
      return {
        reports: readRows(results[0]),
        submissions: readRows(results[1]),
        comments: readRows(results[2]),
      };
    },
  });
  const decide = (target_kind: string, target_id: string, decision: string) =>
    saveCommunityChange(
      supabase.rpc("moderate_community", { target_kind, target_id, decision }),
      () => queue.refetch(),
      "Decision saved.",
    );
  const data = memberId && role.data === true ? queue.data : undefined;
  return (
    <StorefrontPage title="Community Moderation">
      <CommunityPhotoQueue moderator={role.data === true} />
      <PhotoDiscussionModeration member={memberId} allowed={role.data === true} />
      {role.isError && <p role="alert">Could not verify moderator access.</p>}
      {role.data === false && <p role="alert">Moderator access required.</p>}
      {(role.isPending || (role.data && queue.isPending)) && (
        <p role="status">Loading moderation…</p>
      )}
      {queue.isError && (
        <p role="alert">
          Could not load the review queue.{" "}
          <button onClick={() => void queue.refetch()} className="underline">
            Try again
          </button>
        </p>
      )}
      {data && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className={panel}>
            <h2 className="font-display text-xl">Open reports</h2>
            {!data.reports.length && <p>There are no open reports.</p>}
            <ul className="space-y-4">
              {data.reports.map((report) => (
                <li key={report.id} className={row}>
                  <p className="font-bold capitalize">{report.reason}</p>
                  <p className="break-words">
                    {report.product_comments?.body ?? "Comment unavailable"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {report.product_comments?.status === "visible" && (
                      <Button
                        size="sm"
                        variant="brutalBlack"
                        onClick={() => void decide("comment", report.comment_id, "hidden")}
                      >
                        Hide comment
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="brutalBlack"
                      onClick={() => void decide("report", report.id, "resolved")}
                    >
                      Resolve report
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void decide("report", report.id, "dismissed")}
                    >
                      Dismiss report
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className={panel}>
            <h2 className="font-display text-xl">Submitted deals</h2>
            <p>Approval records your decision. It does not publish a product.</p>
            {!data.submissions.length && <p>There are no deals awaiting review.</p>}
            <ul className="space-y-4">
              {data.submissions.map((deal) => (
                <li key={deal.id} className={row}>
                  <h3 className="break-words font-bold">{deal.title}</h3>
                  <p className="break-words">{deal.note}</p>
                  <a
                    href={deal.url}
                    rel="noopener noreferrer"
                    target="_blank"
                    className="block break-all underline"
                  >
                    {deal.url}
                  </a>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="brutalBlack"
                      onClick={() => void decide("submission", deal.id, "approved")}
                    >
                      Approve deal
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void decide("submission", deal.id, "declined")}
                    >
                      Decline deal
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className={panel + " lg:col-span-2"}>
            <h2 className="font-display text-xl">Recent comments</h2>
            {!data.comments.length && <p>There are no comments to review.</p>}
            <ul className="space-y-4">
              {data.comments.map((comment) => (
                <li key={comment.id} className={row}>
                  <p className="break-words">{comment.body}</p>
                  <p className="text-sm capitalize">{comment.status}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {comment.products && (
                      <Link
                        to="/deals/$slug"
                        params={{ slug: comment.products.slug }}
                        hash={`comment-${comment.id}`}
                        className="text-sm underline"
                      >
                        View product discussion
                      </Link>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void decide(
                          "comment",
                          comment.id,
                          comment.status === "visible" ? "hidden" : "visible",
                        )
                      }
                    >
                      {comment.status === "visible" ? "Hide" : "Restore"}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </StorefrontPage>
  );
}
