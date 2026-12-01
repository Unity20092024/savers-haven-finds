# Savers Haven

- Use the existing TanStack Start application, Cloudflare Workers and independent Supabase project.
- Keep the original hosted backend as a recovery reference. Never point development or migration commands at it or at another project's backend.
- Use the Supabase CLI to create migrations in supabase/migrations. Keep data restoration separate from schema migrations and validate changes against an isolated stack first.
- Regenerate src/integrations/supabase/types.ts with the Supabase CLI after schema changes. Let TanStack Router regenerate src/routeTree.gen.ts.
- Use server-side authorization and row-level security. Keep real credentials, database archives, and account data outside Git.
- Run the build, type check, lint and tests before requesting review. Use a feature branch and keep the public release and DNS decisions with the owner.
