# Retailer notes and hosted account verification

The hosted retailer permission change is pending. The legacy Worker used a wildcard retailer query for the storefront. Revoking access to the notes column first would cause that query to fail. The compatibility change uses an explicit public column list, fetches private notes on the server after checking the administrator role, and preserves user-scoped RLS for retailer writes. It uses the existing runtime binding. The change is open for review in [draft PR #5](https://github.com/Unity20092024/savers-haven-finds/pull/5).

In the isolated stack, the storefront rendered before and after the grant change, public loader data excluded notes, direct note reads by both anonymous and signed-in clients returned `42501` after the grant change, and the administrator could still retrieve and update notes through the authorized paths.

## Rollout after owner approval

1. Record the current legacy Worker version and database migration state. Confirm the target Worker and independent Supabase project. Keep the existing routes and runtime bindings.
2. Release the reviewed compatibility patch to the legacy Worker. Confirm the deployed version and its storefront, retailer list, administrator sign-in and retailer editor before touching database permissions.
3. Apply `20261202004622_restrict_retailer_notes.sql` through the migration workflow. Confirm it appears once on the hosted ledger.
4. Confirm guest storefront and retailer reads, denied direct notes reads for both browser roles, and protected retailer editing for an administrator. Check both the legacy Worker and the review branch.

Before step 3, restoring the previous Worker version is safe. After step 3, roll back to a version that already uses explicit retailer columns. Regranting browser access would expose any notes added since the release and requires a separate decision.

## Verify with the existing administrator account

1. Open the [staging sign-in page](https://codex-master-storefront-engagement-savers-haven.buzza2026.workers.dev/auth). Sign in using the existing administrator email and password. Open the account menu and choose Admin. Check that the dashboard loads the catalog, and that Homepage Design and Article Editor open. Review the controls without saving sample content.
2. Sign out. Return to that exact staging sign-in page and choose **Continue with Google**. Use the Google identity associated with the existing administrator. Check that the browser returns to the staging hostname and Admin opens again.
3. If the callback goes to a different site, check Supabase **Authentication → URL Configuration → Redirect URLs** for `https://codex-master-storefront-engagement-savers-haven.buzza2026.workers.dev/auth`, and retain the current Site URL. The Google OAuth client callback remains `https://gtaaiwtbvlzadxgazxka.supabase.co/auth/v1/callback`. Share the visible error and final hostname if the flow fails. Keep passwords, codes and tokens private.
