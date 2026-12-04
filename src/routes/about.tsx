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
      <div className="grid items-center gap-8 rounded-xl bg-paper p-5 sm:p-8 lg:grid-cols-2">
        <div className="max-w-prose space-y-4">
          <h2 className="font-display text-2xl sm:text-4xl">Good finds. Better prices.</h2>
          <p>
            Savers Haven curates products and deals from retailers. Browse by category, explore a
            product’s photos, and vote to share what you think.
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
            className="isolate flex items-center justify-center pb-4"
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
      {!!member && admin.data && (
        <Link to="/admin" className="inline-flex min-h-11 items-center font-bold underline">
          Admin dashboard
        </Link>
      )}
    </StorefrontPage>
  );
}
