# Phase 0 verification

The owner approved the independent infrastructure. Cloudflare Workers staging runs the existing application against the owner-controlled Savers Haven Supabase project. The original Lovable backend remains available for recovery. Public traffic stays on its existing deployment.

## Catalog and staging

| Check | Result |
| --- | --- |
| Backup restoration | The uploaded backup matched the archived export. Clean restorations preserved original IDs and relationships. A second import matched the restored records. A conflicting import rolled back. |
| Hosted records | 16 products, 2 categories, 5 retailers, 7 homepage sections, 1 vote, 1 site-settings row, and 1 administrator role. Clicks, views, and price history are empty after test cleanup. |
| Hosted migrations | The independent baseline and role lookup hardening are present in migration history. |
| Storage | The owner verified upload and signed preview. The storefront served the test image for a published product, and anonymous access to the private bucket was rejected. After confirming that the remaining object was the unreferenced test upload, it was removed through the Storage API. The private bucket is empty. |
| Authentication | The owner verified administrator email sign-in, password recovery and subsequent sign-in, and Google sign-in. Google linked to the existing administrator. Public registration is disabled. |
| Storefront and tracking | A browser rehearsal at 390, 768, and 1280 px verified the hosted catalog, galleries, and guest admin denial. The hosted Worker returned 16 product links and the expected 404 for an unknown affiliate deal. The staging test affiliate route returned 302 and recorded the test click before cleanup. |

## Security and release checks

- The 23 pgTAP checks passed for RLS, role assignment restrictions, private image access, voting, price history, view deduplication, and server-only tracking.
- Type checking, four unit tests, the Worker build, and Wrangler packaging dry run passed. Lint reported six existing Fast Refresh warnings.
- The dependency audit identified a WebSocket advisory in build and test tooling. The lockfile now resolves the patched `ws` 8.23.1. Full and production-only npm audits then returned zero vulnerabilities. [Advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)
- The inspected staging bundles contain no privileged Supabase key. The build rejects privileged keys passed in public Vite variables.
- Supabase Security Advisor reports the intentional server-only votes policy notice and the leaked-password protection warning. Supabase offers leaked-password screening on Pro and above. The project remains on Free. [Supabase password security](https://supabase.com/docs/guides/auth/password-security)
- Merge is pending credential rotation. Supabase still lists the previously exposed secret API key. Database password rotation remains unverified. Replace the Worker's runtime secret, revoke the exposed key in Supabase, reset the exposed database password, and rerun the hosted checks after rotation.

[Phase 0 pull request](https://github.com/Unity20092024/savers-haven-finds/pull/1)
