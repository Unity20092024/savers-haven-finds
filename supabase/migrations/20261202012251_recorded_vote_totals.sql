-- The restored aggregate columns are retained for historical reference. Shopper-facing totals
-- use individual vote rows, and neither visitor identifiers nor draft votes leave the database.
CREATE FUNCTION public.get_recorded_product_vote_counts(p_product_id uuid DEFAULT NULL)
RETURNS TABLE (product_id uuid, thumbs_up integer, thumbs_down integer)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT v.product_id,
    count(*) FILTER (WHERE v.vote_type = 'up')::integer,
    count(*) FILTER (WHERE v.vote_type = 'down')::integer
  FROM public.product_votes AS v
  JOIN public.products AS p ON p.id = v.product_id AND p.is_published
  WHERE p_product_id IS NULL OR v.product_id = p_product_id
  GROUP BY v.product_id;
$$;

CREATE FUNCTION public.cast_recorded_product_vote(
  p_product_id uuid, p_voter_key text, p_vote_type text
)
RETURNS TABLE (thumbs_up integer, thumbs_down integer, user_vote text)
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  recorded_vote text;
BEGIN
  SELECT vote.user_vote INTO STRICT recorded_vote
  FROM public.cast_product_vote(p_product_id, p_voter_key, p_vote_type) AS vote;

  RETURN QUERY
  SELECT coalesce(totals.thumbs_up, 0), coalesce(totals.thumbs_down, 0), recorded_vote
  FROM (VALUES (1)) AS result(row_id)
  LEFT JOIN public.get_recorded_product_vote_counts(p_product_id) AS totals ON true;
END;
$$;

REVOKE ALL ON FUNCTION public.get_recorded_product_vote_counts(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cast_recorded_product_vote(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_recorded_product_vote_counts(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.cast_recorded_product_vote(uuid, text, text) TO service_role;
