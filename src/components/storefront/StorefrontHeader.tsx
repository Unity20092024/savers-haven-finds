import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Menu, Search, UserRound } from "lucide-react";
import { AnnouncementMarquee } from "./AnnouncementMarquee";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { publicSettings } from "@/lib/storefront-settings";
import { readMarquee } from "@/lib/marquee";

const navigation = [
  ["/deals", "All finds"],
  ["/categories", "Categories"],
  ["/trending", "Trending"],
  ["/today", "Today's Deals"],
  ["/featured", "Featured"],
  ["/articles", "Articles"],
  ["/community", "Community"],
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

  return (
    <>
      <AnnouncementMarquee
        settings={readMarquee(data?.settings["announcement_marquee"])}
        initialTime={data?.fetchedAt ?? 0}
      />
      <header className="sticky top-0 z-40 border-b-4 border-ink bg-paper text-ink">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="mr-auto inline-flex items-center gap-1 bg-brand-yellow px-2 py-1 font-display text-sm uppercase tracking-tight brutal-border brutal-shadow-sm sm:px-3 sm:text-xl"
          >
            <img src="/favicon.svg" width={24} height={24} alt="" />
            Savers Haven
          </Link>
          <nav aria-label="Main navigation" className="hidden gap-4 lg:flex">
            {navigation.map(([href, title]) => (
              <a key={href} href={href} className="font-display text-xs uppercase hover:underline">
                {title}
              </a>
            ))}
          </nav>
          <form
            action="/search"
            role="search"
            className="order-last flex w-full min-w-0 brutal-border sm:order-0 sm:w-44 xl:w-52"
          >
            <input
              type="search"
              name="q"
              aria-label="Search finds"
              placeholder="Search finds"
              className="w-full min-w-0 px-2 py-1.5 text-sm"
            />
            <button
              type="submit"
              aria-label="Search"
              className="grid min-w-10 place-items-center border-l-2 border-ink bg-brand-cyan"
            >
              <Search size={16} aria-hidden />
            </button>
          </form>
          {account ? (
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-1 bg-ink px-2 py-2 text-xs font-bold text-paper brutal-border">
                <UserRound size={16} aria-hidden /> Account
              </summary>
              <div className="absolute right-0 top-full z-10 mt-2 min-w-44 max-w-64 space-y-3 bg-paper p-3 brutal-border brutal-shadow">
                {account.email && <p className="break-all text-sm">{account.email}</p>}
                <Link to="/account" className="block font-bold underline">
                  My account
                </Link>
                {(account.moderator || account.admin) && (
                  <Link to="/moderation" className="block font-bold underline">
                    Community moderation
                  </Link>
                )}
                {account.admin && (
                  <Link to="/admin" className="block font-bold underline">
                    Admin dashboard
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
            <Button asChild variant="brutalBlack" size="sm">
              <Link to="/auth">Sign In / Join Free</Link>
            </Button>
          )}
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="storefront-mobile-navigation"
            aria-label="Browse finds"
            onClick={() => setMenuOpen(!menuOpen)}
            className="grid size-10 place-items-center bg-brand-cyan brutal-border lg:hidden"
          >
            <Menu size={20} aria-hidden />
          </button>
          <nav
            id="storefront-mobile-navigation"
            aria-label="Mobile main navigation"
            hidden={!menuOpen}
            className="order-last w-full space-y-1 border-t-2 border-ink pt-2 lg:hidden"
          >
            {navigation.map(([href, title]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
                className="block px-2 py-2 font-bold uppercase hover:bg-brand-yellow"
              >
                {title}
              </a>
            ))}
          </nav>
        </div>
      </header>
    </>
  );
}

export function StorefrontFooter() {
  const links = [
    ["/about", "About"],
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
          to you.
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
