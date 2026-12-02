BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT plan(7);

SELECT ok(NOT has_function_privilege('anon', 'public.get_recorded_product_vote_counts(uuid)', 'EXECUTE'), 'Guests cannot call the aggregate RPC directly');
SELECT ok(NOT has_function_privilege('authenticated', 'public.cast_recorded_product_vote(uuid,text,text)', 'EXECUTE'), 'Members cannot call the raw vote mutation');

INSERT INTO public.categories (id, name, slug)
VALUES ('00000000-0000-4000-8000-000000000041', 'Vote Audit', 'vote-audit');
INSERT INTO public.products (id, category_id, slug, title, short_description, full_description, price_display, merchant_name, affiliate_url, primary_image_url, is_published, thumbs_up, thumbs_down)
VALUES
  ('00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-000000000041','vote-audit','Audit product','Audit description','Full audit description','$10','Test','https://example.test/test','asset:mech-keyboard',true,100,50),
  ('00000000-0000-4000-8000-000000000042','00000000-0000-4000-8000-000000000041','vote-audit-draft','Draft product','Audit description','Full audit description','$10','Test','https://example.test/draft','asset:mech-keyboard',false,500,0);
INSERT INTO public.product_votes (product_id, voter_key, vote_type)
VALUES
  ('00000000-0000-4000-8000-000000000041','legacy-recorded-up','up'),
  ('00000000-0000-4000-8000-000000000042','legacy-recorded-draft','up');

SET LOCAL ROLE service_role;
SELECT results_eq(
  $$ SELECT thumbs_up, thumbs_down FROM public.get_recorded_product_vote_counts('00000000-0000-4000-8000-000000000041') $$,
  $$ VALUES (1, 0) $$,
  'Imported counters do not contribute to recorded totals'
);
SELECT is(
  (SELECT count(*) FROM public.get_recorded_product_vote_counts('00000000-0000-4000-8000-000000000042')),
  0::bigint,
  'Draft votes remain private'
);
SELECT results_eq(
  $$ SELECT * FROM public.cast_recorded_product_vote('00000000-0000-4000-8000-000000000041', 'test-new-voter', 'down') $$,
  $$ VALUES (1, 1, 'down'::text) $$,
  'A new vote returns recorded totals'
);
SELECT results_eq(
  $$ SELECT * FROM public.cast_recorded_product_vote('00000000-0000-4000-8000-000000000041', 'test-new-voter', 'up') $$,
  $$ VALUES (2, 0, 'up'::text) $$,
  'Switching a vote moves the recorded count'
);
SELECT results_eq(
  $$ SELECT * FROM public.cast_recorded_product_vote('00000000-0000-4000-8000-000000000041', 'test-new-voter', 'up') $$,
  $$ VALUES (1, 0, NULL::text) $$,
  'Toggling a vote preserves the existing individual record'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
