# Savers Haven hosted follow-up

## Target and recovery

Verified the independent Savers Haven project `gtaaiwtbvlzadxgazxka`. Supabase reported an empty managed backup list and point-in-time recovery disabled. PostgreSQL connection attempts to the documented session pooler were refused by the execution environment. A read-only Management API export captured all application rows, the migration ledger, storage metadata, and the Auth user’s foreign-key ID. The snapshot was encrypted and the archive checksum was verified before restoring it into an isolated PostgreSQL database. The schema rehearsal used the repository’s Phase 0 schema and applied the role hardening migration already present on the hosted ledger.

The encrypted archive is held outside Git in the restricted workspace. It covers application data and reconstruction of relationships. It omits Supabase-managed Auth credentials and sessions. The hosted migrations leave those records and settings intact. No on-demand managed restore or paid backup feature was enabled.

The rehearsal restored all 16 product IDs, 2 categories, 5 retailers, 7 homepage sections, 1 settings row, 1 administrator role, 2 existing votes, 3 views, and 1 affiliate click. The catalog ID digest was `dfe52dad512cda414010f9fd1cdd02a7` before and after.

## Applied migrations

| Version | Scope |
| --- | --- |
| 20261202012251 | Individual recorded vote totals |
| 20261202085258 | Membership, discussions, moderation and avatar storage |
| 20261202145607 | Recent engagement and guest-vote rate limits |
| 20261202150824 | Native articles, publication and recorded views |
| 20261202154126 | Article saves and append-only historical engagement |

All five ran after a rehearsal with the restored application rows. Version `20261202004622` remains pending. Its retailer column restriction would prevent the legacy Worker’s wildcard retailer read. The hosted retailer notes were all blank. Deploy compatible code to the affected Worker with owner approval before applying that permission change. The Cloudflare production routing and managed Auth configuration were unchanged.

## Hosted verification

- The staging and existing Worker home and sign-in routes responded after migration. The staging catalog includes all 16 products. Trending and HOT routes respond and respect the configured threshold. No hosted product currently has two qualifying recent upvotes.
- A rollback-only hosted test under the actual database roles verified guest vote recording, switching and removal, product comment insertion, article publication and appearance data, deduplicated article views, member-owned article saves, and a historical record attributed to the administrator. Follow-up reads confirmed zero test articles, comments, saves or audit entries persisted. Existing vote, view and affiliate click counts remained intact. Sorted row fingerprints matched the backup for all ten pre-existing public tables.
- Full hosted browser verification of administrator work and third-party sign-in requires an owner-authenticated staging session. Automatic approval review rejected creation of a temporary project-wide secret key because of its broad privileges. Existing keys and credentials were preserved.

## Implementation follow-up

- Homepage Design now resolves product appearance overrides over category defaults and section settings. Administrators can choose a sticker, side and size, and configure badge visibility, text, style, color and placement. Preview and product details use the same decoration components.
- Engagement Records shows totals read from recorded interactions. Historical values require a date range, evidence and reason. Corrections create a new attributed row linked to its predecessor. Private historical records are separate from ranking inputs and displayed live metrics.
- Members can save or remove a published article and find it in their account. The database enforces owner-only access and uniqueness.
- The storefront serves a sitemap of public catalog, category and published article URLs and offers Facebook sharing from product and article details. Selecting a share destination is not treated as confirmed publication.

## Test results

- TypeScript, lint, build and all 16 unit tests passed. All 103 database tests passed on the restored schema. The Vite CSS sourcemap warning remains.
- Isolated browser verification covered product appearance preview, save and rendered sticker/badge placement, historical entry and correction, article save and removal, non-admin access denial and published sitemap inclusion. Axe showed zero WCAG A/AA violations on the tested audit screen.
- The hosted Security Advisor reported informational RLS-without-client-policy notices for the server-only vote and moderator tables. Public-schema warnings concern existing role-checked or aggregate membership functions with fixed search paths. The new audit aggregate stays server-only. The scan did not report warnings for the new saves or history tables.

See the [master requirement checklist](master-requirements-checklist.md) for pending rollout and roadmap requirements.
