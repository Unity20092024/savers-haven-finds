import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { avatarUrl, readRows, saveCommunityChange, useMemberId } from "@/lib/community";
import { ReactionBar, type Reaction } from "./ReactionSticker";

const pageSize = 30;
const productReactions = ["love", "want", "pass"] as const;
const commentReactions = ["like", "love", "laugh", "wow"] as const;
const commentsFor = (productId: string, limit: number) =>
  supabase
    .from("product_comments")
    .select(
      "id,parent_id,author_id,body,status,created_at,edited_at,member_profiles(username,display_name,avatar_path)",
    )
    .eq("product_id", productId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);

type Comment = NonNullable<Awaited<ReturnType<typeof commentsFor>>["data"]>[number];

const inline = "text-sm font-bold underline underline-offset-4";
const textarea = "block w-full rounded border border-ink/40 bg-paper px-3 py-2";

export function ProductCommunity({
  productId,
  discussionOnly = false,
  returnTo,
  onCountChange,
}: {
  productId: string;
  discussionOnly?: boolean;
  returnTo?: string;
  onCountChange?: (total: number) => void;
}) {
  const memberId = useMemberId();
  const [limit, setLimit] = useState(pageSize);
  const [helpful, setHelpful] = useState(false);
  const [collectionId, setCollectionId] = useState("");
  const [busy, setBusy] = useState(false);
  const feed = useQuery({
    queryKey: ["community-product", productId, limit, memberId],
    queryFn: async () => {
      const [comments, reactions, counts] = await Promise.all([
        commentsFor(productId, limit + 1).in("status", ["visible", "deleted"]),
        supabase.rpc("community_reaction_counts", { p_product_id: productId }),
        supabase.rpc("community_comment_counts", { p_product_ids: [productId] }),
      ]);
      return {
        comments: readRows(comments),
        reactions: readRows(reactions),
        total: readRows(counts)[0]?.total ?? 0,
      };
    },
  });
  const count = feed.data?.total;
  useEffect(() => {
    if (count !== undefined) onCountChange?.(count);
  }, [count, onCountChange]);

  const member = useQuery({
    queryKey: ["community-product-self", productId, memberId, limit],
    enabled: !!memberId && !!feed.data,
    queryFn: async () => {
      if (!memberId || !feed.data) return null;
      const ids = feed.data.comments.map((item) => item.id);
      const [collections, saved, productReaction, profile, ownReactions, reports] =
        await Promise.all([
          supabase
            .from("member_collections")
            .select("id,name")
            .eq("member_id", memberId)
            .order("name"),
          supabase
            .from("member_saved_products")
            .select("id,collection_id")
            .eq("product_id", productId)
            .eq("member_id", memberId),
          supabase
            .from("product_member_reactions")
            .select("reaction")
            .eq("product_id", productId)
            .eq("member_id", memberId)
            .limit(1),
          supabase.from("member_profiles").select("id").eq("id", memberId).limit(1),
          ids.length
            ? supabase
                .from("comment_reactions")
                .select("comment_id,reaction")
                .eq("member_id", memberId)
                .in("comment_id", ids)
            : { data: [], error: null },
          ids.length
            ? supabase
                .from("comment_reports")
                .select("comment_id")
                .eq("reporter_id", memberId)
                .in("comment_id", ids)
            : { data: [], error: null },
        ]);
      return {
        collections: readRows(collections),
        saved: readRows(saved),
        productReaction: readRows(productReaction)[0]?.reaction,
        profile: !!readRows(profile).length,
        reactions: readRows(ownReactions),
        reports: readRows(reports),
      };
    },
  });
  const self = memberId ? member.data : null;
  const refresh = async () => {
    await feed.refetch();
    if (memberId) await member.refetch();
  };
  const saved = self?.saved.find((item) => item.collection_id === (collectionId || null));
  const visible = feed.data?.comments.slice(0, limit) ?? [];
  const lookup = new Map(visible.map((comment) => [comment.id, comment]));
  const byParent = new Map<string | null, Comment[]>();
  const counts = new Map<string | null, Record<string, number>>();
  const totals = new Map<string, number>();
  for (const item of feed.data?.reactions ?? []) {
    const perItem = counts.get(item.comment_id) ?? {};
    perItem[item.reaction] = item.total;
    counts.set(item.comment_id, perItem);
    if (item.comment_id)
      totals.set(item.comment_id, (totals.get(item.comment_id) ?? 0) + item.total);
  }
  if (helpful) visible.sort((a, b) => (totals.get(b.id) ?? 0) - (totals.get(a.id) ?? 0));
  for (const comment of visible) {
    const parent = comment.parent_id && lookup.has(comment.parent_id) ? comment.parent_id : null;
    const list = byParent.get(parent) ?? [];
    list.push(comment);
    byParent.set(parent, list);
  }
  for (const [parent, replies] of byParent) {
    if (parent) replies.sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  async function reactToProduct(reaction: Reaction) {
    if (!self || !memberId || busy) return;
    setBusy(true);
    try {
      const current = self.productReaction;
      const request =
        current === reaction
          ? supabase
              .from("product_member_reactions")
              .delete()
              .eq("product_id", productId)
              .eq("member_id", memberId)
          : current
            ? supabase
                .from("product_member_reactions")
                .update({ reaction })
                .eq("product_id", productId)
                .eq("member_id", memberId)
            : supabase.from("product_member_reactions").insert({ product_id: productId, reaction });
      await saveCommunityChange(request, refresh);
    } finally {
      setBusy(false);
    }
  }

  function renderThread(comment: Comment, depth = 0) {
    return (
      <li key={comment.id} id={`comment-${comment.id}`} className="min-w-0 scroll-mt-32 space-y-3">
        <CommentCard
          comment={comment}
          productId={productId}
          memberId={memberId}
          canReply={self?.profile === true}
          counts={counts.get(comment.id) ?? {}}
          reaction={self?.reactions.find((item) => item.comment_id === comment.id)?.reaction}
          reported={self?.reports.some((item) => item.comment_id === comment.id) === true}
          refresh={refresh}
        />
        {!!byParent.get(comment.id)?.length && (
          <ol
            className={
              depth < 2
                ? "ml-2 space-y-3 border-l-2 border-brand-cyan pl-2 sm:ml-5 sm:pl-4"
                : "space-y-3"
            }
          >
            {byParent.get(comment.id)?.map((reply) => renderThread(reply, depth + 1))}
          </ol>
        )}
      </li>
    );
  }

  return (
    <section
      className="space-y-5 rounded-lg bg-brand-cyan/15 p-3 sm:p-6"
      aria-label="Product community"
    >
      {!discussionOnly && (
        <div>
          <h2 className="font-display text-2xl sm:text-3xl">Community</h2>
          <p className="text-sm">Save this find or tell the community what you think.</p>
        </div>
      )}
      {!discussionOnly && (
        <ReactionBar
          options={productReactions}
          value={self?.productReaction}
          counts={counts.get(null) ?? {}}
          onChange={self ? (reaction) => void reactToProduct(reaction) : undefined}
        />
      )}
      {self && !discussionOnly && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm font-bold">
            Save to
            <select
              value={collectionId}
              onChange={(event) => setCollectionId(event.target.value)}
              className="ml-2 rounded border border-ink/30 bg-white px-2 py-1"
            >
              <option value="">Favorites</option>
              {self.collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.name}
                </option>
              ))}
            </select>
          </label>
          <Button
            type="button"
            size="sm"
            variant="brutalBlack"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await saveCommunityChange(
                  saved
                    ? supabase.from("member_saved_products").delete().eq("id", saved.id)
                    : supabase
                        .from("member_saved_products")
                        .insert({ product_id: productId, collection_id: collectionId || null }),
                  refresh,
                  saved ? "Removed from saved finds." : "Find saved.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {saved ? "Remove saved find" : "Save find"}
          </Button>
          <Link to="/account" hash="saved-finds" className={inline}>
            Manage collections
          </Link>
        </div>
      )}
      {member.isError && memberId && <p role="alert">Could not load your community settings.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-xl">
          Comments {feed.data?.total ? `(${feed.data.total})` : ""}
        </h3>
        <label className="text-sm font-bold">
          Sort loaded comments
          <select
            className="ml-2 rounded border border-ink/30 bg-white px-1 py-1"
            value={helpful ? "helpful" : "recent"}
            onChange={(event) => setHelpful(event.target.value === "helpful")}
          >
            <option value="recent">Most recent</option>
            <option value="helpful">Most helpful</option>
          </select>
        </label>
      </div>
      {!memberId && (
        <p>
          <Link className={inline} to="/auth" search={returnTo ? { next: returnTo } : {}}>
            Sign in or join free
          </Link>{" "}
          to save finds, react and join the conversation.
        </p>
      )}
      {self?.profile && (
        <CommentForm
          label="Add a comment"
          submitLabel="Post comment"
          productId={productId}
          refresh={refresh}
        />
      )}
      {self && !self.profile && (
        <p>
          <Link className={inline} to="/account">
            Set up your public profile
          </Link>{" "}
          to post comments.
        </p>
      )}
      {feed.isPending && <p role="status">Loading comments…</p>}
      {feed.isError && (
        <p role="alert">
          Could not load comments.{" "}
          <button type="button" className={inline} onClick={() => void refresh()}>
            Try again
          </button>
        </p>
      )}
      {feed.data && !visible.length && <p>No comments yet.</p>}
      <ol className="space-y-3">{byParent.get(null)?.map((comment) => renderThread(comment))}</ol>
      {(feed.data?.comments.length ?? 0) > limit && (
        <Button
          type="button"
          size="sm"
          variant="brutalBlack"
          onClick={() => setLimit(limit + pageSize)}
        >
          Load more comments
        </Button>
      )}
    </section>
  );
}

function CommentCard({
  comment,
  productId,
  memberId,
  canReply,
  counts,
  reaction,
  reported,
  refresh,
}: {
  comment: Comment;
  productId: string;
  memberId: string | null;
  canReply: boolean;
  counts: Record<string, number>;
  reaction?: string | undefined;
  reported: boolean;
  refresh: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"reply" | "edit" | "report" | null>(null);
  const [busy, setBusy] = useState(false);
  if (comment.status !== "visible")
    return <p className="rounded bg-paper px-3 py-2 text-sm italic">Comment removed.</p>;
  const own = memberId !== null && memberId === comment.author_id;
  const profile = comment.member_profiles;
  const toggle = (next: typeof mode) => setMode(mode === next ? null : next);
  return (
    <article className="space-y-2 rounded-lg border border-ink/15 bg-white p-3 sm:p-4">
      <header className="flex flex-wrap items-center gap-2 text-sm">
        {profile?.avatar_path && (
          <img
            src={avatarUrl(profile.avatar_path)}
            width={32}
            height={32}
            className="size-8 rounded-full object-cover"
            alt=""
          />
        )}
        {profile ? (
          <Link
            to="/members/$username"
            params={{ username: profile.username }}
            className="font-bold underline"
          >
            {profile.display_name}
          </Link>
        ) : (
          <span>Former member</span>
        )}
        <time dateTime={comment.created_at}>{comment.created_at.slice(0, 10)}</time>
        {comment.edited_at && <span>Edited</span>}
      </header>
      <p className="whitespace-pre-wrap break-words">{comment.body}</p>
      <ReactionBar
        options={commentReactions}
        counts={counts}
        value={reaction}
        onChange={
          memberId
            ? async (next) => {
                if (busy) return;
                setBusy(true);
                try {
                  const row = () => supabase.from("comment_reactions");
                  const request =
                    reaction === next
                      ? row().delete().eq("comment_id", comment.id).eq("member_id", memberId)
                      : reaction
                        ? row()
                            .update({ reaction: next })
                            .eq("comment_id", comment.id)
                            .eq("member_id", memberId)
                        : row().insert({ comment_id: comment.id, reaction: next });
                  await saveCommunityChange(request, refresh);
                } finally {
                  setBusy(false);
                }
              }
            : undefined
        }
      />
      <div className="flex flex-wrap gap-3">
        {canReply && (
          <button
            type="button"
            className={inline}
            aria-expanded={mode === "reply"}
            onClick={() => toggle("reply")}
          >
            Reply
          </button>
        )}
        {own && (
          <>
            <button
              type="button"
              className={inline}
              aria-expanded={mode === "edit"}
              onClick={() => toggle("edit")}
            >
              Edit
            </button>
            <button
              type="button"
              className={inline}
              onClick={() => {
                if (window.confirm("Delete this comment? Replies will stay visible.")) {
                  void saveCommunityChange(
                    supabase.rpc("delete_member_comment", { comment_id: comment.id }),
                    refresh,
                    "Comment deleted.",
                  );
                }
              }}
            >
              Delete
            </button>
          </>
        )}
        {!!memberId &&
          !own &&
          (reported ? (
            <span className="text-sm">Reported</span>
          ) : (
            <button
              type="button"
              className={inline}
              aria-expanded={mode === "report"}
              onClick={() => toggle("report")}
            >
              Report
            </button>
          ))}
      </div>
      {(mode === "reply" || mode === "edit") && (
        <CommentForm
          key={mode}
          label={mode === "reply" ? "Write a reply" : "Edit comment"}
          submitLabel={mode === "reply" ? "Post reply" : "Save edit"}
          productId={productId}
          parentId={mode === "reply" ? comment.id : undefined}
          editing={mode === "edit" ? comment : undefined}
          refresh={async () => {
            await refresh();
            setMode(null);
          }}
        />
      )}
      {mode === "report" && (
        <form
          className="space-y-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason"));
            if (
              await saveCommunityChange(
                supabase.from("comment_reports").insert({ comment_id: comment.id, reason }),
                refresh,
                "Report sent for review.",
              )
            )
              setMode(null);
          }}
        >
          <label className="block">
            Report reason
            <select name="reason" className={textarea} required>
              <option value="spam">Spam</option>
              <option value="harassment">Harassment</option>
              <option value="misleading">Misleading information</option>
              <option value="other">Other</option>
            </select>
          </label>
          <Button type="submit" size="sm" variant="brutalBlack">
            Send report
          </Button>
        </form>
      )}
    </article>
  );
}

function CommentForm({
  label,
  submitLabel,
  productId,
  parentId,
  editing,
  refresh,
}: {
  label: string;
  submitLabel: string;
  productId: string;
  parentId?: string | undefined;
  editing?: Comment | undefined;
  refresh: () => unknown;
}) {
  const [submitting, setSubmitting] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body")).trim();
    if (body.length < 2) return;
    setSubmitting(true);
    try {
      const table = () => supabase.from("product_comments");
      const request = editing
        ? table().update({ body }).eq("id", editing.id)
        : table().insert({ product_id: productId, parent_id: parentId ?? null, body });
      if (
        await saveCommunityChange(
          request,
          refresh,
          editing ? "Comment updated." : "Comment posted.",
        )
      )
        form.reset();
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <form className="space-y-2" onSubmit={submit}>
      <label className="block text-sm font-bold">
        {label}
        <textarea
          name="body"
          className={textarea}
          defaultValue={editing?.body}
          rows={3}
          minLength={2}
          maxLength={1600}
          required
        />
      </label>
      <Button type="submit" size="sm" disabled={submitting} variant="brutalBlack">
        {submitLabel}
      </Button>
    </form>
  );
}
