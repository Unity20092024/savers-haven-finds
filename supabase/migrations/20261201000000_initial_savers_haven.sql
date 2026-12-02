-- Independent schema baseline. Restore user records separately from the database export.

-- 1. Roles enum and table
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

REVOKE ALL ON TABLE public.user_roles FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND _user_id = (SELECT auth.uid())
      AND role = _role
  )
$$;

REVOKE ALL ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated;

-- 2. Categories table
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  tagline TEXT NOT NULL DEFAULT '',
  card_style TEXT NOT NULL DEFAULT 'acid-block'
    CHECK (card_style IN ('acid-block', 'zine-cutout', 'cyber-grid', 'signal-poster')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE public.categories FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view categories"
  ON public.categories
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can insert categories"
  ON public.categories
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update categories"
  ON public.categories
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete categories"
  ON public.categories
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 3. Products table
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  price_display TEXT NOT NULL,
  original_price_display TEXT,
  badge_text TEXT,
  merchant_name TEXT NOT NULL DEFAULT 'Partner Deal',
  affiliate_url TEXT NOT NULL,
  primary_image_url TEXT NOT NULL,
  gallery_images TEXT[] NOT NULL DEFAULT '{}',
  thumbs_up INTEGER NOT NULL DEFAULT 0 CHECK (thumbs_up >= 0),
  thumbs_down INTEGER NOT NULL DEFAULT 0 CHECK (thumbs_down >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_category_sort ON public.products (category_id, sort_order, created_at DESC);

REVOKE ALL ON TABLE public.products FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published products"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

CREATE POLICY "Admins can view all products"
  ON public.products
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert products"
  ON public.products
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update products"
  ON public.products
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete products"
  ON public.products
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.touch_products_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_products_updated_at();

-- 4. Product votes table + atomic RPCs
CREATE TABLE public.product_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  voter_key TEXT NOT NULL,
  vote_type TEXT NOT NULL CHECK (vote_type IN ('up', 'down')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_id, voter_key)
);

CREATE INDEX idx_product_votes_voter ON public.product_votes (voter_key);

REVOKE ALL ON TABLE public.product_votes FROM PUBLIC, anon, authenticated, service_role;
GRANT ALL ON public.product_votes TO service_role;

ALTER TABLE public.product_votes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.cast_product_vote(
  p_product_id UUID,
  p_voter_key TEXT,
  p_vote_type TEXT
)
RETURNS TABLE (thumbs_up INTEGER, thumbs_down INTEGER, user_vote TEXT)
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_existing TEXT;
  v_up INTEGER;
  v_down INTEGER;
  v_final_vote TEXT;
BEGIN
  IF p_vote_type IS NULL OR p_vote_type NOT IN ('up', 'down') THEN
    RAISE EXCEPTION 'Invalid vote type';
  END IF;

  IF p_voter_key IS NULL OR length(trim(p_voter_key)) < 8 OR length(p_voter_key) > 128 THEN
    RAISE EXCEPTION 'Invalid voter key';
  END IF;

  PERFORM 1 FROM public.products WHERE id = p_product_id AND is_published = true FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  SELECT vote_type INTO v_existing
  FROM public.product_votes
  WHERE product_id = p_product_id AND voter_key = p_voter_key
  FOR UPDATE;

  IF v_existing IS NULL THEN
    INSERT INTO public.product_votes (product_id, voter_key, vote_type)
    VALUES (p_product_id, p_voter_key, p_vote_type);

    UPDATE public.products p
    SET
      thumbs_up = p.thumbs_up + CASE WHEN p_vote_type = 'up' THEN 1 ELSE 0 END,
      thumbs_down = p.thumbs_down + CASE WHEN p_vote_type = 'down' THEN 1 ELSE 0 END
    WHERE p.id = p_product_id
    RETURNING p.thumbs_up, p.thumbs_down INTO v_up, v_down;

    v_final_vote := p_vote_type;
  ELSIF v_existing = p_vote_type THEN
    DELETE FROM public.product_votes
    WHERE product_id = p_product_id AND voter_key = p_voter_key;

    UPDATE public.products p
    SET
      thumbs_up = GREATEST(0, p.thumbs_up - CASE WHEN p_vote_type = 'up' THEN 1 ELSE 0 END),
      thumbs_down = GREATEST(0, p.thumbs_down - CASE WHEN p_vote_type = 'down' THEN 1 ELSE 0 END)
    WHERE p.id = p_product_id
    RETURNING p.thumbs_up, p.thumbs_down INTO v_up, v_down;

    v_final_vote := NULL;
  ELSE
    UPDATE public.product_votes
    SET vote_type = p_vote_type
    WHERE product_id = p_product_id AND voter_key = p_voter_key;

    UPDATE public.products p
    SET
      thumbs_up = GREATEST(0, p.thumbs_up + CASE WHEN p_vote_type = 'up' THEN 1 ELSE -1 END),
      thumbs_down = GREATEST(0, p.thumbs_down + CASE WHEN p_vote_type = 'down' THEN 1 ELSE -1 END)
    WHERE p.id = p_product_id
    RETURNING p.thumbs_up, p.thumbs_down INTO v_up, v_down;

    v_final_vote := p_vote_type;
  END IF;

  RETURN QUERY SELECT v_up, v_down, v_final_vote;
END;
$$;

REVOKE ALL ON FUNCTION public.cast_product_vote(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cast_product_vote(UUID, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.get_voter_votes(p_voter_key TEXT)
RETURNS TABLE (product_id UUID, vote_type TEXT)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT pv.product_id, pv.vote_type
  FROM public.product_votes pv
  JOIN public.products p ON p.id = pv.product_id AND p.is_published
  WHERE pv.voter_key = p_voter_key
    AND p_voter_key IS NOT NULL
    AND length(trim(p_voter_key)) >= 8
$$;

REVOKE ALL ON FUNCTION public.get_voter_votes(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_voter_votes(TEXT) TO service_role;

-- Storage creates this private bucket before any records are imported.
INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES ('product-images', 'product-images', false,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

-- Storage RLS policies for the private product-images bucket
CREATE POLICY "Admins can view product images"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can upload product images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update product images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete product images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));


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

REVOKE ALL ON TABLE public.retailers FROM PUBLIC, anon, authenticated, service_role;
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
SET search_path = ''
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

REVOKE ALL ON TABLE public.product_clicks FROM PUBLIC, anon, authenticated, service_role;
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

REVOKE ALL ON TABLE public.product_views FROM PUBLIC, anon, authenticated, service_role;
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
SET search_path = ''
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
  WHERE id = p_product_id AND is_published = true
  FOR UPDATE;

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

REVOKE ALL ON FUNCTION public.record_product_view(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_product_view(UUID, TEXT, TEXT, TEXT) TO service_role;

-- Server-only outbound affiliate click recorder (returns ONLY stored http/https URL for published product)
CREATE OR REPLACE FUNCTION public.record_product_click(
  p_slug TEXT,
  p_referrer TEXT DEFAULT NULL,
  p_source_tag TEXT DEFAULT NULL,
  p_voter_key TEXT DEFAULT NULL
)
RETURNS TABLE (affiliate_url TEXT, product_id UUID)
LANGUAGE plpgsql
SET search_path = ''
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

REVOKE ALL ON FUNCTION public.record_product_click(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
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

REVOKE ALL ON TABLE public.homepage_sections FROM PUBLIC, anon, authenticated, service_role;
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


-- 5. Site settings table
CREATE TABLE public.site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE public.site_settings FROM PUBLIC, anon, authenticated, service_role;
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

REVOKE ALL ON TABLE public.product_price_history FROM PUBLIC, anon, authenticated, service_role;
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
SET search_path = ''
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

-- Trigger helpers need no direct API access.
REVOKE ALL ON FUNCTION public.touch_products_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_product_price_change() FROM PUBLIC, anon, authenticated;
