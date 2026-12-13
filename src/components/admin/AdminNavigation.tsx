const groups = [
  [
    "Manage",
    [
      ["Dashboard", "/admin"],
      ["Products", "/admin?tab=products"],
      ["Editorial Studio", "/articles-admin"],
      ["Viral Content Studio", "/studio-admin?area=viral"],
      ["SEO & Social", "/studio-admin?area=seo"],
      ["Media Library", "/studio-admin?area=media"],
    ],
  ],
  [
    "Configure",
    [
      ["Appearance & Design", "/admin?tab=design"],
      ["Affiliate Management", "/admin?tab=affiliate"],
      ["Community Management", "/community-admin"],
      ["Moderation", "/moderation"],
      ["Engagement & Audit", "/engagement-admin"],
      ["Site Settings", "/admin?tab=settings"],
    ],
  ],
] as const;

export function AdminNavigation({ current }: { current: string }) {
  return (
    <nav
      aria-label="Administration areas"
      className="min-w-0 space-y-3 border-2 border-ink bg-paper p-3"
    >
      <div className="flex min-w-0 flex-wrap gap-2 text-sm font-bold wrap-anywhere">
        <a className="underline" href="/admin">
          Admin Dashboard
        </a>
        <span aria-hidden>›</span>
        <span>{current}</span>
      </div>
      {groups.map(([title, links]) => (
        <section key={title}>
          <h2 className="mb-1 text-sm font-display">{title}</h2>
          <ul className="grid gap-1 grid-cols-2 sm:flex sm:flex-wrap">
            {links.map(([label, url]) => (
              <li className="min-w-0" key={label}>
                <a
                  aria-current={label === current ? "page" : undefined}
                  className={`flex min-h-11 items-center wrap-anywhere border border-ink px-2 py-1 text-sm font-bold ${label === current ? "bg-brand-yellow" : "hover:bg-brand-cyan"}`}
                  href={url}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
