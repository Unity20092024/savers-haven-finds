BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions, pg_catalog;

SELECT plan(23);

SELECT is(
  (SELECT count(*) FROM pg_tables WHERE schemaname = 'public'
    AND tablename IN ('categories', 'products', 'retailers', 'homepage_sections', 'site_settings',
         'user_roles', 'product_votes', 'product_clicks', 'product_views', 'product_price_history')
    AND rowsecurity),
  10::bigint, 'Every application table enforces RLS'
);
SELECT is((SELECT public FROM storage.buckets WHERE id = 'product-images'), false, 'Product images are private');
SELECT ok(NOT has_function_privilege('anon', 'record_product_click(text,text,text,text)', 'execute'), 'Guests cannot call the raw click RPC');
SELECT ok(NOT has_function_privilege('authenticated', 'record_product_click(text,text,text,text)', 'execute'), 'User sessions cannot call the raw click RPC');
SELECT ok(has_function_privilege('service_role', 'record_product_click(text,text,text,text)', 'execute'), 'Server can call the click RPC');
SELECT ok(NOT has_function_privilege('anon', 'cast_product_vote(uuid,text,text)', 'execute'), 'Guests use the app server for votes');
SELECT ok(NOT has_function_privilege('authenticated', 'record_product_view(uuid,text,text,text)', 'execute'), 'User sessions cannot call the raw view RPC');
SELECT ok(NOT has_table_privilege('authenticated', 'public.user_roles', 'insert'), 'User sessions cannot grant roles');
SELECT is((SELECT prosecdef FROM pg_catalog.pg_proc WHERE oid = 'public.has_role(uuid,public.app_role)'::regprocedure), false, 'Role lookups run with caller privileges');

INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('00000000-0000-4000-8000-000000000001', 'phase0-admin@example.test', now()),
       ('00000000-0000-4000-8000-000000000002', 'phase0-member@example.test', now());
INSERT INTO public.user_roles (user_id, role)
VALUES ('00000000-0000-4000-8000-000000000001', 'admin');
INSERT INTO storage.objects (bucket_id, name) VALUES ('product-images', 'products/phase-0-test.png');
INSERT INTO public.categories (id, name, slug)
VALUES ('00000000-0000-4000-8000-000000000001', 'Test', 'phase-0-test');
INSERT INTO public.products (
  id, category_id, slug, title, short_description, full_description, price_display,
  merchant_name, affiliate_url, primary_image_url, is_published
) VALUES (
  '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'phase-0-test',
  'Test', 'Test description', 'Test full description', '$10', 'Test',
  'https://example.test/deal', 'asset:mech-keyboard', true
), (
  '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'phase-0-draft',
  'Draft', 'Test description', 'Test full description', '$10', 'Test',
  'https://example.test/draft', 'asset:mech-keyboard', false
);

SET LOCAL ROLE anon;
SELECT is((SELECT count(*) FROM public.products WHERE slug = 'phase-0-draft'), 0::bigint, 'Drafts are private');
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
SELECT is(public.has_role('00000000-0000-4000-8000-000000000002', 'admin'), false, 'New accounts are ordinary users');
SELECT is((SELECT count(*) FROM storage.objects WHERE name = 'products/phase-0-test.png'), 0::bigint, 'Members cannot read private image objects');
SELECT is(public.has_role('00000000-0000-4000-8000-000000000001', 'admin'), false, 'Accounts cannot look up another user role');
WITH updated AS (UPDATE public.products SET title = 'Unauthorized' WHERE slug = 'phase-0-test' RETURNING id)
SELECT is((SELECT count(*) FROM updated), 0::bigint, 'Ordinary accounts cannot edit a product');
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
SELECT is((SELECT count(*) FROM storage.objects WHERE name = 'products/phase-0-test.png'), 1::bigint, 'Admins can read private image objects');
UPDATE public.products SET price_display = '$9' WHERE slug = 'phase-0-test';
SELECT is((SELECT price_cents FROM public.product_price_history WHERE product_id = '00000000-0000-4000-8000-000000000001'), 900, 'Admin price updates create history');
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT is((SELECT user_vote FROM public.cast_product_vote('00000000-0000-4000-8000-000000000001', 'phase0-voter', 'up')), 'up', 'Server vote succeeds');
SELECT is((SELECT user_vote FROM public.cast_product_vote('00000000-0000-4000-8000-000000000001', 'phase0-voter', 'up')), NULL::text, 'A repeat vote toggles off');
SELECT is(public.record_product_view('00000000-0000-4000-8000-000000000001', 'phase0-voter'), 1, 'First view is counted');
SELECT is(public.record_product_view('00000000-0000-4000-8000-000000000001', 'phase0-voter'), 1, 'Repeated view is deduplicated');
SELECT is((SELECT affiliate_url FROM public.record_product_click('phase-0-test')), 'https://example.test/deal', 'Server redirect uses the stored affiliate link');
SELECT is((SELECT count(*) FROM public.product_clicks WHERE product_id = '00000000-0000-4000-8000-000000000001'), 1::bigint, 'The redirect records one outbound click');
SELECT is((SELECT count(*) FROM public.record_product_click('phase-0-draft')), 0::bigint, 'Draft affiliates are unavailable');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
