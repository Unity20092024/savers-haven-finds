import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Bookmark, Menu, Search, UserRound } from "lucide-react";
import { AnnouncementMarquee } from "./AnnouncementMarquee";
import { supabase } from "@/integrations/supabase/client";
import { publicSettings } from "@/lib/storefront-settings";
import { readMarquee } from "@/lib/marquee";

const primaryNavigation = [
  ["/deals", "Discover"],
  ["/featured", "Gifts"],
  ["/today", "Deals"],
  ["/articles", "Guides"],
] as const;

const extraNavigation = [
  ["/deals", "All finds"],
  ["/categories", "Categories"],
  ["/trending", "Trending"],
  ["/today", "Today's Deals"],
  ["/featured", "Featured"],
  ["/articles", "Articles"],
  ["/community", "Community"],
  ["/show-yo-stuff", "Show Yo Stuff"],
] as const;

export function StorefrontHeader() {
  const { data } = useQuery(publicSettings);
  const [account, setAccount] = useState<{
    email: string;
    admin: boolean;
    moderator: boolean;
  } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let version = 0;
    async function refresh() {
      const request = ++version;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const [role, moderator] = user
        ? await Promise.all([
            supabase.rpc("has_role", { _user_id: user.id, _role: "admin" }),
            supabase.rpc("can_moderate_community"),
          ])
        : [null, null];
      if (active && request === version) {
        setAccount(
          user
            ? {
                email: user.email ?? "",
                admin: role?.data === true,
                moderator: moderator?.data === true,
              }
            : null,
        );
      }
    }
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (
        event === "INITIAL_SESSION" ||
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "USER_UPDATED"
      ) {
        // Run auth and role checks outside the Supabase auth event callback.
        window.setTimeout(() => {
          if (active) void refresh();
        }, 0);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const submitHref = account ? "/account#submit-a-deal" : "/auth?next=%2Faccount%23submit-a-deal";
  const savedHref = account ? "/account#saved-finds" : "/auth?next=%2Faccount%23saved-finds";

  return (
    <div className="storefront-masthead">
      <AnnouncementMarquee
        settings={readMarquee(data?.settings["announcement_marquee"])}
        initialTime={data?.fetchedAt ?? 0}
      />
      <header className="storefront-header">
        <div className="storefront-header-inner">
          <Link to="/" className="storefront-wordmark">
            <span>Savers</span>{" "}
            <span>
              Haven{" "}
              <span className="storefront-smile" aria-hidden="true">
                ☺
              </span>
            </span>
          </Link>
          <span className="storefront-tagline" aria-hidden="true">
            Gifts for a more interesting world.
          </span>
          <nav aria-label="Main navigation" className="storefront-primary-nav">
            {primaryNavigation.map(([href, title]) => (
              <Link key={href} to={href} activeProps={{ className: "active" }}>
                {title}
              </Link>
            ))}
          </nav>
          <form action="/search" role="search" className="storefront-search">
            <button type="submit" aria-label="Search">
              <Search size={20} aria-hidden />
            </button>
            <input
              type="search"
              name="q"
              aria-label="Search finds"
              placeholder="Search for odd gifts, cool stuff…"
            />
          </form>
          <a className="storefront-submit" href={submitHref}>
            Submit a find <ArrowUpRight size={17} aria-hidden />
          </a>
          <a
            className="storefront-icon-button storefront-saved"
            href={savedHref}
            aria-label="Saved finds"
          >
            <Bookmark size={21} aria-hidden />
          </a>
          {account ? (
            <details className="relative">
              <summary
                className="storefront-icon-button cursor-pointer list-none"
                aria-label="Account"
              >
                <UserRound size={21} aria-hidden />
              </summary>
              <div className="absolute right-0 top-full z-10 mt-2 min-w-44 max-w-64 space-y-3 bg-paper p-3 text-ink brutal-border brutal-shadow">
                {account.email && <p className="break-all text-sm text-ink">{account.email}</p>}
                <Link to="/account" className="block font-bold underline">
                  My account
                </Link>
                {account.admin && (
                  <Link
                    to="/admin"
                    className="flex min-h-11 items-center justify-center bg-brand-yellow px-2 py-1 text-center font-display text-sm uppercase brutal-border"
                  >
                    Admin Dashboard
                  </Link>
                )}
                {(account.moderator || account.admin) && (
                  <Link to="/moderation" className="block font-bold underline">
                    Community moderation
                  </Link>
                )}
                <button
                  type="button"
                  className="font-bold underline"
                  onClick={() => void supabase.auth.signOut()}
                >
                  Sign out
                </button>
              </div>
            </details>
          ) : (
            <Link
              to="/auth"
              className="storefront-icon-button"
              aria-label="Sign In / Join Free"
              title="Sign In / Join Free"
            >
              <UserRound size={21} aria-hidden />
            </Link>
          )}
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="storefront-mobile-navigation"
            aria-label="Browse finds and site navigation"
            onClick={() => setMenuOpen(!menuOpen)}
            className="storefront-icon-button storefront-menu-toggle"
          >
            <Menu size={20} aria-hidden />
          </button>
          <nav
            id="storefront-mobile-navigation"
            aria-label="Mobile main navigation"
            hidden={!menuOpen}
            className="storefront-menu"
          >
            {[["/about", "About Us"], ...primaryNavigation, ...extraNavigation].map(
              ([href, title]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="storefront-menu-link"
                >
                  {title}
                </a>
              ),
            )}
            <a className="storefront-menu-link" href={submitHref}>
              Submit a find
            </a>
            <a className="storefront-menu-link" href={savedHref}>
              Saved finds
            </a>
          </nav>
        </div>
      </header>
    </div>
  );
}

export function StorefrontFooter() {
  const links = [
    ["/about", "About"],
    ["/show-yo-stuff", "Show Yo Stuff"],
    ["/contact", "Contact"],
    ["/privacy", "Privacy"],
    ["/terms", "Terms"],
    ["/affiliate-disclosure", "Affiliate Disclosure"],
  ];
  return (
    <footer className="mt-8 border-t-4 border-ink bg-ink text-paper">
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-8 sm:px-6">
        <Link to="/" className="font-display text-xl uppercase text-brand-yellow">
          Savers Haven
        </Link>
        <p className="max-w-xl text-sm">
          We may earn a commission when you purchase through a partner link, at no additional cost
          to you. As an Amazon Associate I earn from qualifying purchases.
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          {links.map(([href, title]) => (
            <a key={href} href={href} className="text-sm underline underline-offset-4">
              {title}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
