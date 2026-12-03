import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getCommunityPhotoQueue,
  previewQueuedPhoto,
  reviewCommunityPhoto,
} from "@/lib/community-photos.functions";

export function CommunityPhotoQueue({ moderator }: { moderator: boolean }) {
  const query = useQuery({
    queryKey: ["community-photo-queue"],
    enabled: moderator,
    queryFn: () => getCommunityPhotoQueue(),
  });
  if (!moderator || query.data?.available === false) return null;
  return (
    <section className="space-y-3 rounded-xl border border-ink/25 bg-paper p-4">
      <h2 className="font-display text-xl">Show Yo Stuff moderation</h2>
      {query.isPending && <p role="status">Loading photo submissions…</p>}
      {query.isError && <p role="alert">Photo moderation is unavailable.</p>}
      {query.data?.available && !query.data.queue.length && <p>No submissions to review.</p>}
      {query.data?.queue.map((item) => (
        <QueueEntry key={item.id} item={item} refresh={() => query.refetch()} />
      ))}
    </section>
  );
}

type Entry = Awaited<ReturnType<typeof getCommunityPhotoQueue>>["queue"][number];

function QueueEntry({ item, refresh }: { item: Entry; refresh: () => Promise<unknown> }) {
  const [photo, setPhoto] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );
  async function preview() {
    setBusy(true);
    try {
      const bytes = await previewQueuedPhoto({ data: item.id });
      setPhoto(URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "image/jpeg" })));
    } catch {
      toast.error("Could not open the private photo.");
    } finally {
      setBusy(false);
    }
  }
  async function decide(action: "approved" | "rejected" | "removed" | "featured" | "unfeatured") {
    setBusy(true);
    try {
      await reviewCommunityPhoto({ data: { id: item.id, action, reason } });
      await refresh();
      toast.success("Photo moderation decision saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the photo.");
    } finally {
      setBusy(false);
    }
  }
  const consent = Array.isArray(item.photo_submission_consent)
    ? item.photo_submission_consent[0]
    : item.photo_submission_consent;
  return (
    <article className="space-y-2 border-t border-ink/20 pt-3">
      <h3 className="font-bold">{item.caption || "Untitled photo"}</h3>
      <p className="capitalize">{item.status}</p>
      {consent && (
        <p className="text-sm">
          Terms version {consent.policy_version} accepted {consent.accepted_at.slice(0, 10)}.
        </p>
      )}
      {photo ? (
        <img
          src={photo}
          alt="Private submitted photo"
          className="max-h-64 max-w-full rounded-lg object-contain"
        />
      ) : (
        <Button type="button" variant="outline" disabled={busy} onClick={() => void preview()}>
          Preview photo
        </Button>
      )}
      {item.status === "pending" && (
        <>
          <label className="block text-sm">
            Rejection reason
            <input
              className="block w-full rounded border px-2 py-1"
              maxLength={300}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void decide("approved")}>
              Approve
            </Button>
            <Button
              variant="outline"
              disabled={busy || reason.trim().length < 3}
              onClick={() => void decide("rejected")}
            >
              Reject
            </Button>
          </div>
        </>
      )}
      {item.status === "approved" && (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={busy}
            onClick={() => void decide(item.featured ? "unfeatured" : "featured")}
          >
            {item.featured ? "Unfeature" : "Feature"}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => void decide("removed")}>
            Remove from public view
          </Button>
        </div>
      )}
    </article>
  );
}
