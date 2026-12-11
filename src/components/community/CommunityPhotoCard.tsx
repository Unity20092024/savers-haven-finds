import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PhotoDiscussion } from "./PhotoDiscussion";
import { Link } from "@tanstack/react-router";
import { avatarUrl } from "@/lib/community";
import type { getCommunityPhotos } from "@/lib/community-photos.functions";

type Photo = Awaited<ReturnType<typeof getCommunityPhotos>>["photos"][number];

export function CommunityPhotoCard({
  photo,
  liked,
  onLike,
  likeDisabled = false,
  discussionMember,
}: {
  photo: Photo;
  liked?: boolean;
  onLike?: () => void;
  likeDisabled?: boolean;
  discussionMember?: string | null;
}) {
  const [discussionOpen, setDiscussionOpen] = useState(false);
  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-ink/20 bg-paper">
      <Link
        to="/show-yo-stuff"
        search={{ photo: photo.id, post: undefined }}
        aria-label={`Open photo from ${photo.author}`}
        className="block"
      >
        <img
          loading="lazy"
          src={`/api/community-photo/${photo.id}`}
          alt={photo.caption || `A find shared by ${photo.author}`}
          className="aspect-square w-full bg-brand-cyan/10 object-cover"
        />
      </Link>
      <div className="grid grid-cols-[1fr_auto] items-start gap-1 p-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold">
            {photo.avatar && (
              <img
                src={avatarUrl(photo.avatar)}
                alt=""
                className="size-7 rounded-full object-cover"
              />
            )}
            <span className="wrap-anywhere">{photo.author}</span>
          </div>
          {photo.caption && <p className="wrap-anywhere text-sm">{photo.caption}</p>}
          {photo.topic && <p className="text-xs font-bold">{photo.topic}</p>}
          {photo.publishedAt && (
            <time dateTime={photo.publishedAt} className="text-xs">
              {photo.publishedAt.slice(0, 10)}
            </time>
          )}
        </div>
        <div className="text-center">
          <p className="text-xs font-bold tabular-nums" aria-label={`${photo.likes} likes`}>
            {photo.likes}
          </p>
          {onLike ? (
            <button
              type="button"
              aria-label={liked ? "Remove like" : "Like photo"}
              aria-pressed={liked}
              disabled={likeDisabled}
              className="grid size-11 place-items-center rounded-full text-2xl hover:bg-brand-pink/35 disabled:opacity-50"
              onClick={onLike}
            >
              <span aria-hidden>{liked ? "❤️" : "🩷"}</span>
            </button>
          ) : (
            <span aria-hidden className="text-2xl text-red-600">
              ♥
            </span>
          )}
        </div>
      </div>
      {discussionMember !== undefined && (
        <div className="px-3 pb-2">
          <button
            type="button"
            className="min-h-11 text-sm font-bold underline"
            onClick={() => setDiscussionOpen(true)}
          >
            {photo.comments} {photo.comments === 1 ? "comment" : "comments"}
          </button>
          <Dialog open={discussionOpen} onOpenChange={setDiscussionOpen}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto" aria-describedby={undefined}>
              <DialogHeader>
                <DialogTitle>Comments on {photo.author}’s find</DialogTitle>
              </DialogHeader>
              <PhotoDiscussion photo={photo.id} member={discussionMember} />
            </DialogContent>
          </Dialog>
        </div>
      )}
    </article>
  );
}
