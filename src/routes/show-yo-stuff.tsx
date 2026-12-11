import { PhotoDiscussion } from "@/components/community/PhotoDiscussion";
import { CommunityPhotoCard } from "@/components/community/CommunityPhotoCard";
import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { useMemberId } from "@/lib/community";
import { prepareCommunityPhoto } from "@/lib/community-photo-image";
import {
  getCommunityPhotos,
  getOwnCommunityPhotos,
  removeCommunityPhoto,
  setCommunityPhotoLike,
  submitCommunityPhoto,
} from "@/lib/community-photos.functions";
import { z } from "zod";

export const Route = createFileRoute("/show-yo-stuff")({
  validateSearch: (search) => ({
    photo: z.uuid().safeParse(search["photo"]).data,
    post: search["post"] === true ? true : undefined,
  }),
  loaderDeps: ({ search }) => ({ photo: search.photo }),
  loader: ({ deps }) => getCommunityPhotos({ data: deps.photo ? { id: deps.photo } : {} }),
  head: () => ({ meta: [{ title: "Show Yo Stuff — Savers Haven" }] }),
  component: PhotoBoard,
});

function PhotoBoard() {
  const { available, photos, terms, categories } = Route.useLoaderData();
  const { post, photo: focus } = Route.useSearch();
  const member = useMemberId();
  const router = useRouter();
  const [acceptedVersion, setAcceptedVersion] = useState<number>();
  const [step, setStep] = useState<"closed" | "consent" | "upload">("closed");
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<Blob>();
  const [preview, setPreview] = useState("");
  const own = useQuery({
    queryKey: ["community-photo-owner", member],
    enabled: available && !!member,
    queryFn: () => getOwnCommunityPhotos(),
  });
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const clearPhoto = () => {
    setPhoto(undefined);
    setPreview("");
  };
  const close = () => {
    setStep("closed");
    setAcceptedVersion(undefined);
    clearPhoto();
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!photo || !acceptedVersion || busy) return;
    setBusy(true);
    try {
      const data = new FormData(event.currentTarget);
      data.set("policy", String(acceptedVersion));
      data.set("consent", "accepted");
      data.set("photo", photo, "submission.jpg");
      await submitCommunityPhoto({ data });
      await own.refetch();
      close();
      toast.success("Photo submitted for review.");
    } catch (error) {
      if (error instanceof Error && error.message === "Review the current submission terms") {
        setAcceptedVersion(undefined);
        await router.invalidate();
        setStep("consent");
      }
      toast.error(error instanceof Error ? error.message : "Could not submit the photo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <StorefrontPage title="Show Yo Stuff" word="SHOW">
      {!available ? (
        <p>Photo sharing is coming soon.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-yellow p-4">
            <p className="font-bold">Show the community a find you love.</p>
            {member ? (
              <Button onClick={() => setStep("consent")} disabled={!terms}>
                {post ? "Continue to post your find" : "Post your find"}
              </Button>
            ) : (
              <Button asChild>
                <Link to="/auth" search={{ next: "/show-yo-stuff?post=true" }}>
                  Post your find
                </Link>
              </Button>
            )}
          </div>
          {focus && (
            <Link
              to="/show-yo-stuff"
              search={{ photo: undefined, post: undefined }}
              className="font-bold underline"
            >
              Browse all photos
            </Link>
          )}
          {!photos.length && (
            <p>{focus ? "This photo is unavailable." : "No photos have been approved yet."}</p>
          )}
          <div
            className={focus ? "max-w-lg" : "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"}
          >
            {photos.map((entry) => (
              <CommunityPhotoCard
                key={entry.id}
                photo={entry}
                liked={own.data?.likes.includes(entry.id) ?? false}
                likeDisabled={!!member && !own.data}
                {...(!focus ? { discussionMember: member ?? null } : {})}
                onLike={() => {
                  if (!member) {
                    void router.navigate({
                      to: "/auth",
                      search: { next: `/show-yo-stuff?photo=${entry.id}` },
                    });
                    return;
                  }
                  const liked = own.data?.likes.includes(entry.id);
                  if (!own.data) return;
                  void setCommunityPhotoLike({ data: { id: entry.id, liked: !liked } })
                    .then(() => Promise.all([own.refetch(), router.invalidate()]))
                    .catch(() => toast.error("Could not save your like."));
                }}
              />
            ))}
          </div>
          {focus && photos[0] && (
            <PhotoDiscussion key={focus} photo={focus} member={member ?? null} />
          )}
          {!!member && own.data && (
            <section className="space-y-2 rounded-xl border border-ink/20 p-4">
              <h2 className="font-display text-xl">Your submissions</h2>
              {!own.data.photos.length && <p>No submissions yet.</p>}
              <ul className="divide-y divide-ink/15">
                {own.data.photos.map((item) => (
                  <li key={item.id} className="flex justify-between gap-2 py-2">
                    <div>
                      <p className="break-words font-bold">{item.caption || "Untitled photo"}</p>
                      <p className="capitalize">{item.status}</p>
                      {item.reason && <p className="text-sm">{item.reason}</p>}
                    </div>
                    {item.status !== "removed" && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          void removeCommunityPhoto({ data: item.id })
                            .then(() => Promise.all([own.refetch(), router.invalidate()]))
                            .catch(() => toast.error("Could not remove your photo."));
                        }}
                      >
                        Remove photo
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <Dialog
        open={step !== "closed"}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto bg-paper">
          <DialogHeader>
            <DialogTitle>
              {step === "consent" ? "Ready to show yo stuff?" : "Post your find"}
            </DialogTitle>
            <DialogDescription>
              {step === "consent"
                ? "Do you accept these terms?"
                : "An administrator or moderator will review your photo."}
            </DialogDescription>
          </DialogHeader>
          {step === "consent" && terms ? (
            <>
              <p>{terms.body}</p>
              <div className="flex flex-wrap gap-3 text-sm font-bold underline">
                <Link to="/terms">Community guidelines</Link>
                <Link to="/photo-privacy">Photo submission terms</Link>
                <Link to="/privacy">Privacy policy</Link>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={close}>
                  Nope
                </Button>
                <Button
                  onClick={() => {
                    setAcceptedVersion(terms.version);
                    setStep("upload");
                  }}
                >
                  I'm fine with it!
                </Button>
              </div>
            </>
          ) : (
            <form className="space-y-3" onSubmit={submit}>
              <label className="block">
                Choose a photo
                <input
                  className="block w-full"
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const chosen = event.target.files?.[0];
                    if (!chosen) return;
                    clearPhoto();
                    setBusy(true);
                    void prepareCommunityPhoto(chosen)
                      .then(setPhoto)
                      .catch(() =>
                        toast.error("Could not open that photo. Choose a JPEG, PNG or WebP photo."),
                      )
                      .finally(() => setBusy(false));
                  }}
                />
              </label>
              {preview && (
                <div className="space-y-2">
                  <img
                    src={preview}
                    alt="Selected photo preview"
                    className="max-h-52 w-full object-contain"
                  />
                  <Button type="button" variant="outline" onClick={clearPhoto}>
                    Remove selected photo
                  </Button>
                </div>
              )}
              <label className="block">
                Caption
                <textarea
                  name="caption"
                  maxLength={300}
                  className="block w-full rounded border p-2"
                />
              </label>
              <label className="block">
                Category
                <select name="category" className="block w-full rounded border p-2">
                  <option value="">Optional category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" disabled={!photo || busy}>
                Submit for review
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </StorefrontPage>
  );
}
