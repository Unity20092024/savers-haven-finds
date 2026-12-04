import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { avatarUrl } from "@/lib/community";
import {
  changePhotoComment,
  getPhotoDiscussion,
  postPhotoComment,
  reportPhotoContent,
} from "@/lib/photo-discussion.functions";

const input = "block w-full rounded-md border border-ink/35 bg-white p-2";
type Comment = Awaited<ReturnType<typeof getPhotoDiscussion>>["comments"][number];
type Action =
  { type: "edit" | "reply" | "report" | "remove"; item: Comment } | { type: "report-photo" };

export function PhotoDiscussion({ photo, member }: { photo: string; member: string | null }) {
  const router = useRouter();
  const discussion = useQuery({
    queryKey: ["photo-discussion", photo, member],
    queryFn: () => getPhotoDiscussion({ data: photo }),
  });
  const [action, setAction] = useState<Action>();
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const comments = discussion.data?.comments ?? [];
  const roots = comments.filter((entry) => !entry.parent);
  function select(next?: Action) {
    setAction(next);
    setText(next?.type === "edit" ? next.item.body : "");
    setNotice("");
    setError(false);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError(false);
    try {
      switch (action?.type) {
        case "report-photo":
          await reportPhotoContent({ data: { photo, reason: text } });
          break;
        case "report":
          await reportPhotoContent({ data: { photo, comment: action.item.id, reason: text } });
          break;
        case "edit":
          await changePhotoComment({ data: { comment: action.item.id, body: text } });
          break;
        case "reply":
          await postPhotoComment({ data: { photo, parent: action.item.id, body: text } });
          break;
        case "remove":
          await changePhotoComment({ data: { comment: action.item.id } });
          break;
        default:
          await postPhotoComment({ data: { photo, body: text } });
      }
      select();
      setNotice(
        action?.type.startsWith("report") ? "Report sent for moderation." : "Discussion updated.",
      );
      if (action?.type !== "report" && action?.type !== "report-photo") {
        await Promise.all([discussion.refetch(), router.invalidate()]);
      }
    } catch (failure) {
      setError(true);
      setNotice(failure instanceof Error ? failure.message : "Could not save this action.");
    } finally {
      setBusy(false);
    }
  }
  const renderComment = (comment: Comment) => (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {comment.avatar && (
          <img
            src={avatarUrl(comment.avatar)}
            alt=""
            className="size-7 rounded-full object-cover"
          />
        )}
        <strong>{comment.author}</strong>
        <time dateTime={comment.createdAt}>{comment.createdAt.slice(0, 10)}</time>
        {comment.editedAt && <span>Edited</span>}
      </div>
      <p className="whitespace-pre-wrap wrap-anywhere">{comment.body}</p>
      {member && (
        <div className="flex flex-wrap gap-3 text-sm font-bold underline">
          {!comment.parent && (
            <button
              type="button"
              className="min-h-11"
              onClick={() => select({ type: "reply", item: comment })}
            >
              Reply
            </button>
          )}
          {comment.editable ? (
            <>
              <button
                type="button"
                className="min-h-11"
                onClick={() => select({ type: "edit", item: comment })}
              >
                Edit
              </button>
              <button
                type="button"
                className="min-h-11"
                onClick={() => select({ type: "remove", item: comment })}
              >
                Remove
              </button>
            </>
          ) : (
            <button
              type="button"
              className="min-h-11"
              onClick={() => select({ type: "report", item: comment })}
            >
              Report comment
            </button>
          )}
        </div>
      )}
    </>
  );
  if (discussion.data?.available === false) return <p>Photo discussion is coming soon.</p>;
  const reporting = action?.type === "report" || action?.type === "report-photo";
  const prompt = reporting
    ? "Reason for report"
    : action?.type === "edit"
      ? "Edit comment"
      : action?.type === "reply"
        ? "Write a reply"
        : "Write a comment";
  return (
    <section
      aria-label="Photo discussion"
      className="space-y-4 rounded-md border border-ink/20 bg-paper p-4"
    >
      <h2 className="font-display text-xl">Photo discussion</h2>
      {discussion.isPending && <p role="status">Loading comments…</p>}
      {discussion.isError && (
        <p role="alert">
          Could not load comments.{" "}
          <button type="button" className="underline" onClick={() => void discussion.refetch()}>
            Try again
          </button>
        </p>
      )}
      {discussion.data?.available && !comments.length && <p>No comments yet.</p>}
      <ol className="space-y-4">
        {roots.map((root) => (
          <li key={root.id} className="space-y-2 border-b border-ink/15 pb-3">
            {renderComment(root)}
            <ol className="space-y-3 border-l border-ink/20 pl-3">
              {comments
                .filter((entry) => entry.parent === root.id)
                .map((entry) => (
                  <li key={entry.id} className="space-y-1">
                    {renderComment(entry)}
                  </li>
                ))}
            </ol>
          </li>
        ))}
      </ol>
      {!member ? (
        <Link
          to="/auth"
          search={{ next: `/show-yo-stuff?photo=${photo}` }}
          className="font-bold underline"
        >
          Sign in to comment or report this photo
        </Link>
      ) : (
        discussion.data?.available && (
          <form onSubmit={save} className="space-y-2">
            {action?.type === "remove" ? (
              <p>Remove your comment from the public discussion?</p>
            ) : (
              <label className="block">
                {prompt}
                <textarea
                  className={input}
                  required
                  minLength={reporting ? 3 : 1}
                  maxLength={reporting ? 300 : 1000}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </label>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled={busy} type="submit">
                {action?.type === "remove"
                  ? "Confirm removal"
                  : reporting
                    ? "Send report"
                    : action?.type === "edit"
                      ? "Save edit"
                      : action?.type === "reply"
                        ? "Post reply"
                        : "Post comment"}
              </Button>
              {action ? (
                <Button type="button" variant="outline" onClick={() => select()}>
                  Cancel
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => select({ type: "report-photo" })}
                >
                  Report photo
                </Button>
              )}
            </div>
          </form>
        )
      )}
      {notice && <p role={error ? "alert" : "status"}>{notice}</p>}
    </section>
  );
}
