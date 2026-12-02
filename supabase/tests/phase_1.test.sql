BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT plan(6);

SELECT ok(NOT has_column_privilege('anon', 'public.retailers', 'notes', 'SELECT'), 'Guest cannot read retailer notes');
SELECT ok(NOT has_column_privilege('authenticated', 'public.retailers', 'notes', 'SELECT'), 'Member cannot read retailer notes directly');
SELECT ok(has_column_privilege('service_role', 'public.retailers', 'notes', 'SELECT'), 'Authorized server can read retailer notes');
SELECT ok(has_column_privilege('anon', 'public.retailers', 'slug', 'SELECT'), 'Guest can read retailer slugs for discovery');
SELECT ok(has_column_privilege('authenticated', 'public.retailers', 'name', 'SELECT'), 'Member can read public retailer names');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.retailers'::regclass), 'Retailer RLS remains enabled');

SELECT * FROM finish();
ROLLBACK;
