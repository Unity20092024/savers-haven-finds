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

## Independent deployment

1. Verify the new project reference and organization, then link the Supabase CLI with npx supabase link --project-ref PROJECT_REF. Review the target and pending history with npx supabase migration list and npx supabase db push --dry-run before applying the baseline to the new project. Import the catalog and provision the administrator before accepting traffic.
2. Run npm run typecheck, npm run lint, npm test, and npm run build. Run npx supabase test db on the disposable local stack for database policy and function verification.
3. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the Worker build environment. Keep SUPABASE_SECRET_KEY as a Worker secret, set with npx wrangler secret put SUPABASE_SECRET_KEY for the correct Worker. It is never a VITE_ variable.
4. Preview the built app with npm run preview. After account authorization, npm run deploy deploys the Worker. Verify authentication, uploads, storefront rendering and outbound redirects on the staging URL before switching public traffic.

The December 1 export contains no uploaded product images. Repository assets provide the hero and catalog photos. The new bucket starts private, and the public media endpoint serves only images referenced by published products.
