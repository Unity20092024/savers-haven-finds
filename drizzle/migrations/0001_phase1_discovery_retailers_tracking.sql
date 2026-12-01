-- 1. Retailers table
CREATE TABLE public.retailers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  website_url TEXT,
  affiliate_program TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.retailers TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.retailers TO authenticated;
GRANT ALL ON public.retailers TO service_role;

ALTER TABLE public.retailers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active retailers"
  ON public.retailers
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE POLICY "Admins can view all retailers"
  ON public.retailers
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert retailers"
  ON public.retailers
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update retailers"
  ON public.retailers
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete retailers"
  ON public.retailers
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_retailers_updated_at
  BEFORE UPDATE ON public.retailers
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- Populate retailers from existing distinct merchant_name values
INSERT INTO public.retailers (name, slug, affiliate_program)
SELECT DISTINCT
  trim(merchant_name) AS name,
  trim(both '-' FROM regexp_replace(lower(trim(merchant_name)), '[^a-z0-9]+', '-', 'g')) AS slug,
  'Partner Affiliate Program'
FROM public.products
WHERE merchant_name IS NOT NULL AND length(trim(merchant_name)) > 0
ON CONFLICT (name) DO NOTHING;

-- 2. Additive columns on public.products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS retailer_id UUID REFERENCES public.retailers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_trending BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_editors_pick BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS promo_starts_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS promo_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  ADD COLUMN IF NOT EXISTS click_count INTEGER NOT NULL DEFAULT 0 CHECK (click_count >= 0);

-- Backfill slugs ONLY where NULL (using title + unique suffix if duplicate)
WITH base_slugs AS (
  SELECT
    id,
    trim(both '-' FROM regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g')) AS raw_slug,
    row_number() OVER (
      PARTITION BY trim(both '-' FROM regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g'))
      ORDER BY created_at, id
    ) AS rn
  FROM public.products
  WHERE slug IS NULL
)
UPDATE public.products p
SET slug = CASE
  WHEN b.raw_slug = '' THEN 'deal-' || substr(p.id::text, 1, 8)
  WHEN b.rn = 1 THEN b.raw_slug
  ELSE b.raw_slug || '-' || b.rn::text
END
FROM base_slugs b
WHERE p.id = b.id AND p.slug IS NULL;

-- Link existing products to matching retailers where retailer_id IS NULL
UPDATE public.products p
SET retailer_id = r.id
FROM public.retailers r
WHERE p.retailer_id IS NULL
  AND lower(trim(p.merchant_name)) = lower(trim(r.name));

ALTER TABLE public.products ALTER COLUMN slug SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_slug_unique ON public.products (slug);
CREATE INDEX IF NOT EXISTS idx_products_retailer ON public.products (retailer_id);
CREATE INDEX IF NOT EXISTS idx_products_flags ON public.products (is_published, is_featured, is_trending, is_editors_pick);

-- 3. Product Clicks & Views tracking tables (no direct browser writes)
CREATE TABLE public.product_clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  retailer_id UUID REFERENCES public.retailers(id) ON DELETE SET NULL,
  referrer TEXT,
  source_tag TEXT,
  voter_key TEXT,
  clicked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_clicks_product_time ON public.product_clicks (product_id, clicked_at DESC);

GRANT SELECT ON public.product_clicks TO authenticated;
GRANT ALL ON public.product_clicks TO service_role;

ALTER TABLE public.product_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view product clicks"
  ON public.product_clicks
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.product_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  voter_key TEXT NOT NULL,
  referrer TEXT,
  source_tag TEXT,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_views_dedup ON public.product_views (product_id, voter_key, viewed_at DESC);

GRANT SELECT ON public.product_views TO authenticated;
GRANT ALL ON public.product_views TO service_role;

ALTER TABLE public.product_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view product views"
  ON public.product_views
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Throttled product view RPC (at most 1 counted view per visitor per product per hour)
CREATE OR REPLACE FUNCTION public.record_product_view(
  p_product_id UUID,
  p_voter_key TEXT,
  p_referrer TEXT DEFAULT NULL,
  p_source_tag TEXT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_views INTEGER;
  v_recent BOOLEAN;
BEGIN
  IF p_voter_key IS NULL OR length(trim(p_voter_key)) < 8 OR length(p_voter_key) > 128 THEN
    RAISE EXCEPTION 'Invalid visitor key';
  END IF;

  SELECT view_count INTO v_views
  FROM public.products
  WHERE id = p_product_id AND is_published = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.product_views
    WHERE product_id = p_product_id
      AND voter_key = p_voter_key
      AND viewed_at > now() - interval '1 hour'
  ) INTO v_recent;

  IF NOT v_recent THEN
    INSERT INTO public.product_views (product_id, voter_key, referrer, source_tag)
    VALUES (
      p_product_id,
      p_voter_key,
      left(coalesce(p_referrer, ''), 500),
      left(coalesce(p_source_tag, ''), 64)
    );

    UPDATE public.products
    SET view_count = view_count + 1
    WHERE id = p_product_id
    RETURNING view_count INTO v_views;
  END IF;

  RETURN v_views;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_product_view(UUID, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- Server-only outbound affiliate click recorder (returns ONLY stored http/https URL for published product)
CREATE OR REPLACE FUNCTION public.record_product_click(
  p_slug TEXT,
  p_referrer TEXT DEFAULT NULL,
  p_source_tag TEXT DEFAULT NULL,
  p_voter_key TEXT DEFAULT NULL
)
RETURNS TABLE (affiliate_url TEXT, product_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prod RECORD;
BEGIN
  SELECT p.id, p.retailer_id, p.affiliate_url
  INTO v_prod
  FROM public.products p
  WHERE p.slug = p_slug AND p.is_published = true;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_prod.affiliate_url IS NULL OR v_prod.affiliate_url !~* '^https?://' THEN
    RETURN;
  END IF;

  INSERT INTO public.product_clicks (product_id, retailer_id, referrer, source_tag, voter_key)
  VALUES (
    v_prod.id,
    v_prod.retailer_id,
    left(coalesce(p_referrer, ''), 500),
    left(coalesce(p_source_tag, ''), 64),
    left(coalesce(p_voter_key, ''), 128)
  );

  UPDATE public.products
  SET click_count = click_count + 1
  WHERE id = v_prod.id;

  RETURN QUERY SELECT v_prod.affiliate_url, v_prod.id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_product_click(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_product_click(TEXT, TEXT, TEXT, TEXT) TO service_role;

-- 4. Homepage sections table (admin-controlled visibility and ordering)
CREATE TABLE public.homepage_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key TEXT NOT NULL UNIQUE
    CHECK (section_key IN (
      'category_blocks',
      'featured',
      'todays_deals',
      'trending',
      'most_popular',
      'recently_added',
      'editors_picks'
    )),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  is_visible BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.homepage_sections TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.homepage_sections TO authenticated;
GRANT ALL ON public.homepage_sections TO service_role;

ALTER TABLE public.homepage_sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view homepage sections"
  ON public.homepage_sections
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can manage homepage sections"
  ON public.homepage_sections
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_homepage_sections_updated_at
  BEFORE UPDATE ON public.homepage_sections
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.homepage_sections (section_key, title, subtitle, is_visible, sort_order) VALUES
  ('category_blocks', 'DEALS BY CATEGORY', '4-wide brutalist wall — new card style every 8 drops', true, 1),
  ('featured', 'FEATURED DISCOVERIES', 'Hand-picked spotlight deals from the Savers Haven desk', false, 2),
  ('todays_deals', 'TODAY''S BEST DEALS', 'Active promos and freshest steals live right now', false, 3),
  ('trending', 'TRENDING NOW', 'Most-voted finds moving up the Savers Haven board', false, 4),
  ('most_popular', 'MOST POPULAR', 'All-time community favorites by thumbs-up votes', false, 5),
  ('recently_added', 'RECENTLY ADDED', 'Newest drops just published to Savers Haven', false, 6),
  ('editors_picks', 'EDITOR''S PICKS', 'Tested bargains our team stands behind', false, 7)
ON CONFLICT (section_key) DO NOTHING;

-- 5. Site settings table
CREATE TABLE public.site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view public site settings"
  ON public.site_settings
  FOR SELECT
  TO anon, authenticated
  USING (is_public = true);

CREATE POLICY "Admins can manage all site settings"
  ON public.site_settings
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.site_settings (key, value, is_public) VALUES
  (
    'contact_info',
    '{"email": "hello@savershaven.example", "response_time": "1–2 business days", "note": "Placeholder contact details — update these in Admin or ask to edit."}'::jsonb,
    true
  )
ON CONFLICT (key) DO NOTHING;

-- 6. Price history table (records dated entries ONLY when an admin updates a price; zero fabricated backfill)
CREATE TABLE public.product_price_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  price_display TEXT NOT NULL,
  original_price_display TEXT,
  price_cents INTEGER,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_price_history_product_time ON public.product_price_history (product_id, recorded_at DESC);

GRANT SELECT ON public.product_price_history TO anon, authenticated;
GRANT INSERT, DELETE ON public.product_price_history TO authenticated;
GRANT ALL ON public.product_price_history TO service_role;

ALTER TABLE public.product_price_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view price history of published products"
  ON public.product_price_history
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_price_history.product_id AND p.is_published = true
    )
  );

CREATE POLICY "Admins can manage price history"
  ON public.product_price_history
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.log_product_price_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT;
  v_cents INTEGER;
BEGIN
  IF NEW.price_display IS DISTINCT FROM OLD.price_display
     OR NEW.original_price_display IS DISTINCT FROM OLD.original_price_display THEN
    v_clean := regexp_replace(coalesce(NEW.price_display, ''), '[^0-9.]', '', 'g');
    IF v_clean ~ '^[0-9]+(\.[0-9]{1,2})?$' THEN
      v_cents := round((v_clean::numeric) * 100)::integer;
    ELSE
      v_cents := NULL;
    END IF;

    INSERT INTO public.product_price_history (
      product_id,
      price_display,
      original_price_display,
      price_cents
    )
    VALUES (
      NEW.id,
      NEW.price_display,
      NEW.original_price_display,
      v_cents
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_products_price_history
  AFTER UPDATE OF price_display, original_price_display ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.log_product_price_change();
