import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useMemberId } from "@/lib/community";
import { supabase } from "@/integrations/supabase/client";
import { StorefrontPage } from "./Discovery";

const pages = {
  about: {
    title: "About Savers Haven",
    word: "ABOUT",
    paragraphs: [
      "Savers Haven curates products and deals from retailers. Browse by category, explore a product’s photos, and vote to share what you think.",
      "Savers Haven does not sell or ship products. Your purchase takes place on the linked retailer’s website.",
    ],
  },
  privacy: {
    title: "Privacy",
    word: "PRIVACY",
    paragraphs: [
      "Savers Haven uses browser storage to remember anonymous votes and, when you sign in, to maintain your session. Product views and outbound clicks are recorded to understand how the storefront is used.",
      "Your profile display name, username, avatar and published comments are public. Your saved finds, collections and vote history are private. Moderators can review reports and submitted deals.",
      "If you sign in, Supabase Auth processes your account information. A sign-in provider may also process your information under its own privacy policy. When you follow a retailer link, the retailer’s privacy policy applies.",
    ],
  },
  terms: {
    title: "Terms",
    word: "TERMS",
    paragraphs: [
      "Savers Haven provides product information and links for shopping research. Prices, availability, and promotions may change. Check the retailer’s listing before purchasing.",
      "Keep comments and deal submissions relevant and respectful. Share only links and images you have permission to share, and avoid posting private information. Moderators may hide content that violates these terms.",
      "The retailer handles the purchase, payment, shipping, and returns under its own terms. Contact the retailer for order support.",
    ],
  },
  "affiliate-disclosure": {
    title: "Affiliate Disclosure",
    word: "DISCLOSURE",
    paragraphs: [
      "As an Amazon Associate I earn from qualifying purchases.",
      "Savers Haven may earn a commission when you buy through a retailer link at no additional cost to you. Buy buttons and links to partner retailers can be affiliate links.",
      "Price and availability are set by the retailer. Confirm current details on the retailer’s website.",
    ],
  },
} as const;

export function InfoPage({ page }: { page: keyof typeof pages }) {
  const { title, word, paragraphs } = pages[page];
  return (
    <StorefrontPage title={title} word={word}>
      <div className="max-w-3xl space-y-4 bg-paper p-4 leading-relaxed brutal-border sm:p-6">
        {paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <a href="/contact" className="font-bold underline">
          Contact Savers Haven
        </a>
      </div>
      {page === "affiliate-disclosure" && <AdministratorEntrance />}
    </StorefrontPage>
  );
}

function AdministratorEntrance() {
  const id = useMemberId();
  const role = useQuery({
    queryKey: ["affiliate-policy-admin", id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (!id) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: id, _role: "admin" });
      return !error && data === true;
    },
  });
  return id && role.data === true ? (
    <Link
      to="/admin"
      className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
    >
      Administrator access
    </Link>
  ) : null;
}
