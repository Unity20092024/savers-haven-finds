import { createFileRoute, Link } from "@tanstack/react-router";
import { StorefrontPage } from "@/components/storefront/Discovery";
import { getPublicPhotoPolicy } from "@/lib/photo-discussion.functions";

export const Route = createFileRoute("/photo-privacy")({
  loader: () => getPublicPhotoPolicy(),
  head: () => ({ meta: [{ title: "Photo Submission Terms — Savers Haven" }] }),
  component: PhotoPrivacy,
});

function PhotoPrivacy() {
  const policy = Route.useLoaderData();
  return (
    <StorefrontPage title="Photo Submission Terms">
      <section className="max-w-prose space-y-4">
        {policy ? (
          <>
            <h2 className="font-bold">Policy version {policy.version}</h2>
            <p className="whitespace-pre-wrap">{policy.body}</p>
          </>
        ) : (
          <p>Photo submission has yet to open.</p>
        )}
        <p>
          <Link to="/privacy" className="font-bold underline">
            Read the Savers Haven Privacy Policy
          </Link>
        </p>
      </section>
    </StorefrontPage>
  );
}
