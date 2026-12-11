import { createFileRoute, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { supabase } from "@/integrations/supabase/client";
import { avatarUrl, readRows } from "@/lib/community";

export const Route = createFileRoute("/members/$username")({
  beforeLoad: ({ params }) => {
    if (!/^[a-z][a-z0-9_]{2,23}$/.test(params.username)) throw notFound();
  },
  head: ({ params }) => ({ meta: [{ title: `@${params.username} — Savers Haven` }] }),
  component: MemberProfile,
});

function MemberProfile() {
  const { username } = Route.useParams();
  const profile = useQuery({
    queryKey: ["public-member", username],
    queryFn: async () =>
      readRows(
        await supabase
          .from("member_profiles")
          .select("username,display_name,avatar_path")
          .eq("username", username)
          .limit(1),
      )[0] ?? null,
  });
  return (
    <StorefrontPage title={profile.data?.display_name ?? `@${username}`}>
      <section className="space-y-3 rounded-lg bg-brand-cyan/20 p-6">
        {profile.isPending && <p role="status">Loading member profile…</p>}
        {profile.isError && <p role="alert">Could not load this profile.</p>}
        {profile.data === null && <p>This member profile is unavailable.</p>}
        {profile.data && (
          <>
            {profile.data.avatar_path && (
              <img
                className="size-24 rounded-full object-cover"
                src={avatarUrl(profile.data.avatar_path)}
                width={96}
                height={96}
                alt=""
              />
            )}
            <p className="font-bold">@{profile.data.username}</p>
          </>
        )}
      </section>
    </StorefrontPage>
  );
}
