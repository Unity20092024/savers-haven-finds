import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { readDesign } from "@/lib/editorial";
import { resolveProductImage } from "@/lib/product-images";
import { useMemberId } from "@/lib/community";
import { supabase } from "@/integrations/supabase/client";
import { publicSettings } from "@/lib/storefront-settings";

export const Route = createFileRoute("/about")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicSettings),
  head: () => ({ meta: [{ title: "About Us — Savers Haven" }] }),
  component: AboutUs,
});

function AboutUs() {
  const { data } = useSuspenseQuery(publicSettings);
  const member = useMemberId();
  const admin = useQuery({
    queryKey: ["about-admin-role", member],
    enabled: !!member,
    queryFn: async () => {
      if (!member) return false;
      const result = await supabase.rpc("has_role", { _user_id: member, _role: "admin" });
      return result.data === true;
    },
  });
  const team =
    readDesign(data.settings["homepage_design"]).aboutTeam?.filter(
      (member) => member.name && member.image,
    ) ?? [];
  return (
    <StorefrontPage title="About Savers Haven" word="ABOUT">
      <div className="about-editorial grid items-center gap-8 bg-paper p-5 sm:p-8 lg:grid-cols-2">
        <div className="max-w-prose space-y-4">
          <h2 className="font-display text-2xl sm:text-4xl">Good finds. Brighter days.</h2>
          <p>
            We created Savers Haven because finding something cool is even better when you have
            people to share it with. Discover interesting products, talk about your favorite finds,
            and find gifts worth getting excited about.
          </p>
          <p>
            Savers Haven does not sell or ship products. Your purchase takes place on the linked
            retailer’s website.
          </p>
          <Link to="/contact" className="inline-flex min-h-11 items-center font-bold underline">
            Contact Savers Haven
          </Link>
        </div>
        {team.length > 0 && (
          <section
            aria-label="The Savers Haven team"
            className="about-team isolate flex items-center justify-center pb-4"
          >
            {team.map((member, index) => (
              <figure
                key={index}
                className={`relative w-[55%] max-w-56 rounded-lg border-2 border-ink bg-paper p-2 shadow-md ${index === 0 ? "-rotate-3" : "-ml-5 translate-y-5 rotate-3"}`}
              >
                <img
                  alt={member.name}
                  src={resolveProductImage(member.image)}
                  className="aspect-square w-full rounded-md object-cover"
                />
                <figcaption className="wrap-anywhere px-1 py-2 text-sm">
                  <strong>{member.name}</strong>
                  {member.role && <p>{member.role}</p>}
                </figcaption>
              </figure>
            ))}
          </section>
        )}
      </div>
      <nav
        aria-label="About Savers Haven"
        className="flex flex-wrap gap-x-6 gap-y-2 border-t-2 border-ink pt-3 font-bold"
      >
        <Link to="/photo-privacy" className="inline-flex min-h-11 items-center underline">
          Photo Privacy
        </Link>
        <Link to="/affiliate-disclosure" className="inline-flex min-h-11 items-center underline">
          Affiliate Info
        </Link>
        {admin.data ? (
          <Link to="/admin" className="inline-flex min-h-11 items-center underline">
            Admin
          </Link>
        ) : !member ? (
          <Link
            to="/auth"
            search={{ next: "/admin" }}
            className="inline-flex min-h-11 items-center underline"
          >
            Admin
          </Link>
        ) : null}
      </nav>
    </StorefrontPage>
  );
}
