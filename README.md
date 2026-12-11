# Savers Haven Finds

An affiliate deal storefront and catalog admin built with TanStack Start, Supabase, and Cloudflare Workers.

## Local setup

Use Node 24, npm, Docker, and PostgreSQL client tools compatible with the export. Install locked dependencies with npm ci. Start a local stack with npx supabase start. The Supabase CLI applies the migration in supabase/migrations. Copy .env.example to .env.local and get the local URL and publishable key from npx supabase status. Set the local service-role key as SUPABASE_SECRET_KEY in .dev.vars. Run npm run dev -- --port 3000.

The baseline contains schema only. To use existing catalog data, export PGDATABASE with the connection string for the isolated target, then run python3 scripts/restore-catalog.py /absolute/path/to/export.backup. Use PostgreSQL 18 client tools when reading the December 1 backup, which was produced by pg_dump 18. The importer copies only application tables, preserves primary keys, runs in a transaction, and rejects differences on rerun. Run it before the restored site accepts traffic. Keep the archive outside the repository. The two historical Drizzle migrations are available at Git revision 4b0b977, and the new Supabase baseline is the active migration path.

## Administrator setup

In the new Supabase dashboard, disable public signups and create the administrator using the existing verified owner email. Use a password the owner controls or let the owner set one through the recovery flow. Enable email and verify recovery delivery. The default SMTP service only sends to project teammates. Add custom SMTP if required.

After verifying the account's user ID and confirmed email in **Authentication → Users**, execute this statement as the database owner in the new Savers Haven project only. Substitute the verified ID.

    insert into public.user_roles (user_id, role)
    select id, 'admin'::public.app_role
    from auth.users
    where id = '<verified-user-id>'::uuid and email_confirmed_at is not null
    on conflict (user_id, role) do nothing
    returning user_id;

Enable the Google provider with a Google Web OAuth client. Register the callback shown in Supabase, and add the app's exact /auth and /reset-password URLs in Supabase Auth URL configuration. Keep the Google secret in Supabase. Users establishing a session on the independent project sign in again. Old sessions and provider identities are excluded from the transfer.

Supabase's leaked-password screening requires Pro or higher. The project stays on Free with public registration disabled during staging. Use a unique password for the administrator account. [Supabase password security](https://supabase.com/docs/guides/auth/password-security)

## Cloudflare Workers Free staging

The Phase 0 Worker is named **savers-haven** in wrangler.jsonc. Use its workers.dev URL for staging and keep the public domain on the existing release until cutover is approved.

1. In Cloudflare **Workers & Pages**, open the **savers-haven** Worker. If it does not exist and the repository import flow only offers the default branch, create a Worker named **savers-haven** using the Hello World template first. This reserves the staging Worker without building the GitHub default branch.
2. In the Worker's **Settings → Build**, connect GitHub if needed and grant access to **Unity20092024/savers-haven-finds** only. Use the repository root, set the build command to **npm run build**, and set the deploy command to **npx wrangler deploy**.
3. After connecting the repository, go to **Settings → Build → Branch control**. Set **Production branch** to **codex/phase-0-independence** and turn off **Enable Preview Builds**. The selected branch controls deployment to this staging Worker. Leave the public domain on its existing deployment.
4. Under **Settings → Build → Build variables and secrets**, add **NODE_VERSION** with value **24**, **VITE_SUPABASE_URL** with the independent project's URL, and **VITE_SUPABASE_PUBLISHABLE_KEY** with its publishable key. These variables are embedded in the build.
5. Under **Settings → Variables and Secrets**, add **SUPABASE_SECRET_KEY** as a **Secret** with a current server key from the independent project. Keep this value out of build variables, Vite variables, and Git. A push to the selected branch triggers the app build. Copy the **workers.dev** URL from the Worker dashboard.
6. In the same Supabase project's **Authentication → URL Configuration**, allow the staging URL's exact **/auth** and **/reset-password** paths. Verify sign-in, password recovery, uploads, storefront rendering, and outbound redirects on staging before switching public traffic.

For local checks, run npm run typecheck, npm run lint, npm test, and npm run build. Run npx supabase test db on a disposable local stack. Worker packaging can be checked with npx wrangler deploy --dry-run from a built checkout.

For a future hosted database change, verify the new project reference, link with npx supabase link --project-ref PROJECT_REF, and review npx supabase migration list --remote and npx supabase db push --remote --dry-run --skip-vault before applying a pending migration. The Phase 0 migrations and catalog have already been applied to the independent project.

The December 1 export contains no uploaded product images. Repository assets provide the hero and catalog photos. The new bucket is private, and the public media endpoint serves only images referenced by published products.

The [Phase 0 verification report](docs/phase-0-verification.md) records the restored catalog, staging tests, and credential rotation.

The [Phase 1 development and verification log](docs/phase-1-verification.md) covers storefront controls, CSV import, and deployment order for the retailer permissions migration.
