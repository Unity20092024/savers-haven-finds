import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { avatarUrl, readRows, saveCommunityChange, useMemberId } from "@/lib/community";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [{ title: "My Account — Savers Haven" }, { name: "robots", content: "noindex" }],
  }),
  component: Account,
});

const heading = "font-display text-xl";
const panel = "min-w-0 space-y-4 rounded-lg border border-ink/20 bg-white p-4 sm:p-6";
const field = "block w-full rounded border border-ink/40 bg-paper px-3 py-2";

function Account() {
  const { user } = Route.useRouteContext();
  const memberId = useMemberId();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const adminRole = useQuery({
    queryKey: ["account-admin-role", user.id],
    enabled: memberId === user.id,
    queryFn: async () => {
      const result = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      return result.data === true;
    },
  });
  const data = useQuery({
    queryKey: ["member-account", memberId],
    enabled: memberId === user.id,
    queryFn: async () => {
      const results = await Promise.all([
        supabase.from("member_profiles").select("*").eq("id", user.id).limit(1),
        supabase.from("member_collections").select("*").eq("member_id", user.id).order("name"),
        supabase
          .from("member_saved_products")
          .select("id,collection_id,products(title,slug)")
          .eq("member_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("deal_submissions")
          .select("id,title,status")
          .eq("member_id", user.id)
          .order("created_at", { ascending: false })
          .limit(25),
        supabase
          .from("product_comments")
          .select("id,body,product_id,products(title,slug)")
          .eq("author_id", user.id)
          .eq("status", "visible")
          .order("created_at", { ascending: false })
          .limit(25),
        supabase.rpc("member_vote_history"),
        supabase
          .from("product_member_reactions")
          .select("product_id,reaction,products(title,slug)")
          .eq("member_id", user.id)
          .order("created_at", { ascending: false })
          .limit(25),
        supabase
          .from("member_saved_articles")
          .select("article_id,articles(title,slug)")
          .eq("member_id", user.id)
          .order("created_at", { ascending: false }),
      ]);
      const [
        profiles,
        collections,
        saved,
        submissions,
        comments,
        votesResult,
        reactions,
        savedArticles,
      ] = results;
      const votes = readRows(votesResult);
      const products = votes.length
        ? readRows(
            await supabase
              .from("products")
              .select("id,title,slug")
              .in(
                "id",
                votes.map((vote) => vote.product_id),
              ),
          )
        : [];
      return {
        profile: readRows(profiles)[0],
        collections: readRows(collections),
        saved: readRows(saved),
        savedArticles: savedArticles.error?.code === "PGRST205" ? [] : readRows(savedArticles),
        submissions: readRows(submissions),
        comments: readRows(comments),
        reactions: readRows(reactions),
        votes: votes.map((vote) => ({
          ...vote,
          product: products.find((product) => product.id === vote.product_id),
        })),
      };
    },
  });
  const refresh = () => data.refetch();
  const details = data.data;

  return (
    <StorefrontPage title="My Account">
      <div className="flex flex-wrap gap-2">
        {["Profile", "Saved finds", "Saved articles", "Submit a deal", "Activity"].map((label) => (
          <a
            key={label}
            href={`#${label.toLowerCase().replaceAll(" ", "-")}`}
            className="rounded-full bg-brand-yellow px-3 py-2 text-sm font-bold underline"
          >
            {label}
          </a>
        ))}
        {memberId === user.id && adminRole.data && (
          <Link
            to="/admin"
            className="rounded-full border border-ink px-3 py-2 text-sm font-bold underline"
          >
            Admin dashboard
          </Link>
        )}
        <button
          type="button"
          className="px-3 py-2 text-sm font-bold underline"
          onClick={async () => {
            const { error } = await supabase.auth.signOut();
            if (error) toast.error("Could not sign out.");
            else await navigate({ to: "/" });
          }}
        >
          Sign out
        </button>
      </div>
      {data.isPending && <p role="status">Loading your account…</p>}
      {data.isError && (
        <p role="alert">
          Could not load your account.{" "}
          <button onClick={() => void refresh()} className="underline">
            Try again
          </button>
        </p>
      )}
      {memberId === user.id && details && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ProfileEditor
            key={details.profile?.username ?? user.id}
            memberId={user.id}
            profile={details.profile}
            refresh={refresh}
          />
          <section id="saved-finds" className={panel}>
            <h2 className={heading}>Saved finds</h2>
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const name = String(new FormData(form).get("collection")).trim();
                if (
                  name &&
                  (await saveCommunityChange(
                    supabase.from("member_collections").insert({ name }),
                    refresh,
                    "Collection created.",
                  ))
                )
                  form.reset();
              }}
            >
              <label className="min-w-0 grow">
                New collection
                <input
                  name="collection"
                  className={field}
                  required
                  maxLength={60}
                  placeholder="Wishlist, gift ideas…"
                />
              </label>
              <Button type="submit" variant="brutalBlack">
                Create
              </Button>
            </form>
            {[{ id: null, name: "Favorites" }, ...details.collections].map((collection) => (
              <div
                key={collection.id ?? "favorites"}
                className="space-y-2 border-t border-ink/20 pt-3"
              >
                {collection.id ? (
                  <CollectionEditor id={collection.id} name={collection.name} refresh={refresh} />
                ) : (
                  <h3 className="font-bold">Favorites</h3>
                )}
                <ul className="space-y-2">
                  {details.saved
                    .filter((item) => item.collection_id === collection.id)
                    .map((item) => (
                      <li key={item.id} className="flex flex-wrap justify-between gap-2">
                        {item.products ? (
                          <Link
                            to="/deals/$slug"
                            params={{ slug: item.products.slug }}
                            className="min-w-0 break-words underline"
                          >
                            {item.products.title}
                          </Link>
                        ) : (
                          "Unavailable find"
                        )}
                        <button
                          type="button"
                          aria-label={`Remove ${item.products?.title ?? "unavailable find"} from ${collection.name}`}
                          className="text-sm underline"
                          onClick={() =>
                            void saveCommunityChange(
                              supabase.from("member_saved_products").delete().eq("id", item.id),
                              refresh,
                            )
                          }
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                </ul>
                {!details.saved.some((item) => item.collection_id === collection.id) && (
                  <p className="text-sm">No finds saved here yet.</p>
                )}
              </div>
            ))}
          </section>
          <section id="submit-a-deal" className={panel}>
            <h2 className={heading}>Submit a deal</h2>
            <p>Share a find for the Savers Haven team to review.</p>
            <form
              className="space-y-3"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const input = new FormData(form);
                const url = URL.parse(String(input.get("url")).trim());
                if (!url || url.protocol !== "https:" || url.username || url.password) {
                  toast.error("Enter a secure retailer link starting with https://.");
                  return;
                }
                if (
                  await saveCommunityChange(
                    supabase.from("deal_submissions").insert({
                      title: String(input.get("title")).trim(),
                      url: url.href,
                      note: String(input.get("note")).trim(),
                    }),
                    refresh,
                    "Deal sent for review.",
                  )
                )
                  form.reset();
              }}
            >
              <label className="block">
                Deal title
                <input name="title" className={field} minLength={3} maxLength={120} required />
              </label>
              <label className="block">
                Retailer link
                <input name="url" type="url" className={field} maxLength={1000} required />
              </label>
              <label className="block">
                What makes it a good deal?
                <textarea name="note" className={field} maxLength={1000} rows={3} />
              </label>
              <Button type="submit" variant="brutalBlack">
                Send for review
              </Button>
            </form>
            {!!details.submissions.length && (
              <ul className="space-y-1">
                {details.submissions.map((item) => (
                  <li key={item.id}>
                    {item.title} · <span className="capitalize">{item.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section id="saved-articles" className={panel}>
            <h2 className={heading}>Saved articles</h2>
            {!details.savedArticles.length && (
              <p>
                No articles saved yet.{" "}
                <Link to="/articles" search={{ page: 1 }} className="font-bold underline">
                  Browse articles
                </Link>
              </p>
            )}
            <ul className="space-y-2">
              {details.savedArticles.map((item) => (
                <li key={item.article_id} className="flex flex-wrap justify-between gap-2">
                  {item.articles ? (
                    <Link
                      to="/articles/$slug"
                      params={{ slug: item.articles.slug }}
                      className="font-bold underline"
                    >
                      {item.articles.title}
                    </Link>
                  ) : (
                    "Unavailable article"
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${item.articles?.title ?? "unavailable article"} from saved articles`}
                    className="text-sm underline"
                    onClick={() =>
                      void saveCommunityChange(
                        supabase
                          .from("member_saved_articles")
                          .delete()
                          .eq("member_id", user.id)
                          .eq("article_id", item.article_id),
                        async () => {
                          await Promise.all([
                            refresh(),
                            cache.invalidateQueries({
                              queryKey: ["article-saved", user.id, item.article_id],
                            }),
                          ]);
                        },
                      )
                    }
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section id="activity" className={panel}>
            <h2 className={heading}>Activity</h2>
            <h3 className="font-bold">Your votes</h3>
            {details.votes.length ? (
              <ul className="space-y-1">
                {details.votes.map((vote) => (
                  <li key={vote.product_id}>
                    {vote.product && (
                      <Link
                        to="/deals/$slug"
                        params={{ slug: vote.product.slug }}
                        className="underline"
                      >
                        {vote.product.title}
                      </Link>
                    )}{" "}
                    · {vote.vote_type === "up" ? "Upvote" : "Downvote"}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No signed-in votes yet.</p>
            )}
            <h3 className="font-bold">Product reactions</h3>
            {details.reactions.length ? (
              <ul className="space-y-1">
                {details.reactions.map((reaction) => (
                  <li key={reaction.product_id}>
                    {reaction.products && (
                      <Link
                        to="/deals/$slug"
                        params={{ slug: reaction.products.slug }}
                        className="underline"
                      >
                        {reaction.products.title}
                      </Link>
                    )}{" "}
                    · <span className="capitalize">{reaction.reaction}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No product reactions yet.</p>
            )}
            <h3 className="font-bold">Recent comments</h3>
            {details.comments.length ? (
              <ul className="space-y-1">
                {details.comments.map((comment) => (
                  <li key={comment.id}>
                    <p className="break-words">{comment.body}</p>
                    {comment.products && (
                      <Link
                        to="/deals/$slug"
                        params={{ slug: comment.products.slug }}
                        hash={`comment-${comment.id}`}
                        className="text-sm underline"
                      >
                        {comment.products.title}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No visible comments yet.</p>
            )}
          </section>
        </div>
      )}
    </StorefrontPage>
  );
}

function CollectionEditor({
  id,
  name,
  refresh,
}: {
  id: string;
  name: string;
  refresh: () => unknown;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {editing ? (
        <form
          className="flex min-w-0 grow items-end gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get("name")).trim();
            if (
              name &&
              (await saveCommunityChange(
                supabase.from("member_collections").update({ name }).eq("id", id),
                refresh,
              ))
            )
              setEditing(false);
          }}
        >
          <label className="min-w-0 grow">
            Collection name
            <input name="name" className={field} defaultValue={name} required maxLength={60} />
          </label>
          <button type="submit" className="underline">
            Save
          </button>
        </form>
      ) : (
        <h3 className="mr-auto font-bold">{name}</h3>
      )}
      <button type="button" className="text-sm underline" onClick={() => setEditing(!editing)}>
        {editing ? "Cancel" : "Rename"}
      </button>
      {!editing && (
        <button
          type="button"
          className="text-sm underline"
          onClick={() => {
            if (window.confirm(`Delete “${name}” and its saved finds?`))
              void saveCommunityChange(
                supabase.from("member_collections").delete().eq("id", id),
                refresh,
              );
          }}
        >
          Delete
        </button>
      )}
    </div>
  );
}

function ProfileEditor({
  memberId,
  profile,
  refresh,
}: {
  memberId: string;
  profile?: Tables<"member_profiles"> | undefined;
  refresh: () => unknown;
}) {
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const input = new FormData(form);
    const file = input.get("avatar");
    const values = {
      username: String(input.get("username")).trim().toLowerCase(),
      display_name: String(input.get("name")).trim(),
    };
    const extensions: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    setBusy(true);
    try {
      if (file instanceof File && file.size && (!extensions[file.type] || file.size > 2_000_000)) {
        toast.error("Choose a JPEG, PNG or WebP image under 2 MB.");
        return;
      }
      const request = profile
        ? supabase.from("member_profiles").update(values).eq("id", memberId)
        : supabase.from("member_profiles").insert({ id: memberId, ...values });
      if (!(await saveCommunityChange(request, refresh))) return;
      if (file instanceof File && file.size) {
        const path = `${memberId}/avatar.${extensions[file.type]}`;
        const { error } = await supabase.storage
          .from("member-avatars")
          .upload(path, file, { upsert: true, cacheControl: "60" });
        if (error) {
          toast.error("Profile saved. Avatar upload failed.");
          return;
        }
        if (
          !(await saveCommunityChange(
            supabase.from("member_profiles").update({ avatar_path: path }).eq("id", memberId),
            refresh,
          ))
        )
          return;
        if (profile?.avatar_path && profile.avatar_path !== path)
          await supabase.storage.from("member-avatars").remove([profile.avatar_path]);
        const picker = form.elements.namedItem("avatar");
        if (picker instanceof HTMLInputElement) picker.value = "";
      }
      toast.success("Profile saved.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="profile" className={panel}>
      <h2 className={heading}>Public profile</h2>
      <p>Your display name, username and avatar are public.</p>
      {profile && (
        <Link
          to="/members/$username"
          params={{ username: profile.username }}
          className="font-bold underline"
        >
          @{profile.username}
        </Link>
      )}
      {profile?.avatar_path && (
        <img
          src={avatarUrl(profile.avatar_path)}
          width={64}
          height={64}
          className="size-16 rounded-full object-cover"
          alt=""
        />
      )}
      <form className="space-y-3" onSubmit={submit}>
        <label className="block">
          Display name
          <input
            name="name"
            className={field}
            defaultValue={profile?.display_name}
            minLength={2}
            maxLength={48}
            required
          />
        </label>
        <label className="block">
          Username
          <input
            name="username"
            className={field}
            defaultValue={profile?.username}
            pattern="[a-zA-Z][a-zA-Z0-9_]{2,23}"
            aria-describedby="username-help"
            required
          />
        </label>
        <p id="username-help" className="text-sm">
          Start with a letter and use 3–24 letters, numbers or underscores.
        </p>
        <label className="block">
          Avatar
          <input
            className={field}
            name="avatar"
            type="file"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy} variant="brutalBlack">
            Save profile
          </Button>
          {profile?.avatar_path && (
            <button
              type="button"
              disabled={busy}
              className="underline"
              onClick={async () => {
                const path = profile.avatar_path;
                if (
                  path &&
                  (await saveCommunityChange(
                    supabase
                      .from("member_profiles")
                      .update({ avatar_path: null })
                      .eq("id", memberId),
                    refresh,
                  ))
                ) {
                  await saveCommunityChange(
                    supabase.storage.from("member-avatars").remove([path]),
                    refresh,
                  );
                }
              }}
            >
              Remove avatar
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
