import { createFileRoute } from "@tanstack/react-router";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { publicSettings } from "@/lib/storefront-settings";
import { readDesign } from "@/lib/editorial";

export const Route = createFileRoute("/contact")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicSettings),
  head: () => ({ meta: [{ title: "Contact — Savers Haven" }] }),
  component: Contact,
});

function Contact() {
  const { settings } = Route.useLoaderData();
  const { contactEmail } = readDesign(settings["homepage_design"]);
  return (
    <StorefrontPage title="Contact" word="CONTACT">
      <div className="max-w-3xl space-y-4 bg-paper p-4 brutal-border sm:p-6">
        <p>
          For orders, shipping, returns, or billing, contact the retailer that handled your
          purchase.
        </p>
        {contactEmail ? (
          <a href={`mailto:${contactEmail}`} className="font-bold underline">
            {contactEmail}
          </a>
        ) : (
          <p>A public contact address has yet to be provided.</p>
        )}
      </div>
    </StorefrontPage>
  );
}
