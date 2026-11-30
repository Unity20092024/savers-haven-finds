-- 1. Roles enum and table
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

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
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

-- Auto-grant admin role only when verified email matches mplsmntowers@gmail.com
CREATE OR REPLACE FUNCTION public.grant_verified_admin_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL
     AND NEW.email IS NOT NULL
     AND lower(NEW.email) = 'mplsmntowers@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_grant_verified_admin ON auth.users;
CREATE TRIGGER on_auth_user_grant_verified_admin
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.grant_verified_admin_role();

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
SET search_path = public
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

GRANT ALL ON public.product_votes TO service_role;

ALTER TABLE public.product_votes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.cast_product_vote(
  p_product_id UUID,
  p_voter_key TEXT,
  p_vote_type TEXT
)
RETURNS TABLE (thumbs_up INTEGER, thumbs_down INTEGER, user_vote TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing TEXT;
  v_up INTEGER;
  v_down INTEGER;
  v_final_vote TEXT;
BEGIN
  IF p_vote_type NOT IN ('up', 'down') THEN
    RAISE EXCEPTION 'Invalid vote type';
  END IF;

  IF p_voter_key IS NULL OR length(trim(p_voter_key)) < 8 OR length(p_voter_key) > 128 THEN
    RAISE EXCEPTION 'Invalid voter key';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.products WHERE id = p_product_id AND is_published = true
  ) THEN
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

GRANT EXECUTE ON FUNCTION public.cast_product_vote(UUID, TEXT, TEXT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_voter_votes(p_voter_key TEXT)
RETURNS TABLE (product_id UUID, vote_type TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT pv.product_id, pv.vote_type
  FROM public.product_votes pv
  WHERE pv.voter_key = p_voter_key
    AND p_voter_key IS NOT NULL
    AND length(trim(p_voter_key)) >= 8
$$;

GRANT EXECUTE ON FUNCTION public.get_voter_votes(TEXT) TO anon, authenticated, service_role;

-- 5. Storage RLS policies for private product-images bucket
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

-- 6. Seed 2 distinct categories with 8 products each (16 total)
INSERT INTO public.categories (id, name, slug, tagline, card_style, sort_order) VALUES
  ('11111111-1111-4111-8111-111111111101', 'TECH STEALS', 'tech-steals', 'LOUD MARKDOWNS ON DAILY AUDIO, CHARGING & DESK HARDWARE', 'acid-block', 1),
  ('11111111-1111-4111-8111-111111111102', 'HOME & DESK FINDS', 'home-desk-finds', 'BRUTAL BARGAINS FOR WORKSPACES, COFFEE CORNERS & ROOMS', 'zine-cutout', 2);

INSERT INTO public.products (
  category_id, title, short_description, full_description,
  price_display, original_price_display, badge_text, merchant_name,
  affiliate_url, primary_image_url, gallery_images, thumbs_up, thumbs_down, sort_order
) VALUES
  -- CATEGORY 1: TECH STEALS (8 CARDS -> 2 FULL ROWS OF 4)
  (
    '11111111-1111-4111-8111-111111111101',
    'KeyPulse 65% Mechanical Board',
    'Hot-swappable tactile switches with double-shot yellow PBT caps and gasket mount.',
    'Built with a solid aluminum switch plate, factory-lubed tactile switches, and south-facing RGB backlight. Tri-mode Bluetooth 5.1, 2.4GHz dongle, and detachable USB-C cable make it a steal under $50.',
    '$49', '$99', '51% OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=65+mechanical+keyboard',
    'asset:mech-keyboard',
    ARRAY['asset:mech-keyboard', 'asset:ergo-mouse', 'asset:usbc-hub'],
    142, 11, 1
  ),
  (
    '11111111-1111-4111-8111-111111111101',
    'VoltBass ANC Over-Ear Cans',
    '45dB hybrid noise cancellation with 60-hour battery and plush memory foam cups.',
    'Blocks out commuter hum and open-office chatter with dual-mic hybrid ANC. Supports multipoint Bluetooth pairing, 10-minute rapid charge for 6 hours of playback, and crisp custom 40mm titanium drivers.',
    '$64', '$139', 'HOT DROP', 'Best Buy Partner',
    'https://www.bestbuy.com/site/searchpage.jsp?st=anc+headphones',
    'asset:anc-headphones',
    ARRAY['asset:anc-headphones', 'asset:mini-speaker', 'asset:power-bank'],
    189, 14, 2
  ),
  (
    '11111111-1111-4111-8111-111111111101',
    'CyberCell 20K 65W Power Bank',
    'Clear shell 20,000mAh laptop battery with live wattage OLED readout.',
    'Charges a MacBook Air, handheld console, and phone simultaneously via dual USB-C PD 65W ports. Clear polycarbonate shell shows off the high-density 21700 cells and real-time voltage/wattage screen.',
    '$39', '$79', '50% OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=65w+transparent+power+bank',
    'asset:power-bank',
    ARRAY['asset:power-bank', 'asset:gan-charger', 'asset:usbc-hub'],
    96, 8, 3
  ),
  (
    '11111111-1111-4111-8111-111111111101',
    'AlloyDock 7-in-1 USB-C Hub',
    '4K60 HDMI, 100W pass-through charging, SD/TF readers in machined aluminum.',
    'Turns one laptop port into a full workstation without overheating. Features braided stress-relief cable, dual 5Gbps USB-A ports, UHS-I card readers, and crisp 4K 60Hz external display support.',
    '$22', '$45', 'UNDER $25', 'Newegg Partner',
    'https://www.newegg.com/p/pl?d=usb+c+hub+4k60',
    'asset:usbc-hub',
    ARRAY['asset:usbc-hub', 'asset:gan-charger', 'asset:laptop-stand'],
    74, 19, 4
  ),
  (
    '11111111-1111-4111-8111-111111111101',
    'AxisLift Vertical Ergo Mouse',
    '57-degree wrist-saving grip with silent clicks and 4000 DPI precision scroll.',
    'Engineered to end forearm strain during long editing or spreadsheet marathons. Connects to three devices at once, charges via USB-C for 90 days per fill, and glides on PTFE skates.',
    '$29', '$59', '51% OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=vertical+ergonomic+wireless+mouse',
    'asset:ergo-mouse',
    ARRAY['asset:ergo-mouse', 'asset:mech-keyboard', 'asset:desk-organizer'],
    63, 27, 5
  ),
  (
    '11111111-1111-4111-8111-111111111101',
    'ClipBoom IP67 Mini Speaker',
    'Waterproof pocket speaker with built-in alloy carabiner and punchy bass radiator.',
    'Drop it in a backpack, clip it to a bike, or bring it into the shower—IP67 dust and waterproof sealing handles everything. Pair two units in stereo mode for 14 hours of crisp outdoor audio.',
    '$27', '$55', 'BEST SELLER', 'Target Partner',
    'https://www.target.com/s?searchTerm=waterproof+clip+bluetooth+speaker',
    'asset:mini-speaker',
    ARRAY['asset:mini-speaker', 'asset:anc-headphones', 'asset:power-bank'],
    118, 9, 6
  ),
  (
    '11111111-1111-4111-8111-111111111101',
    'SharpCam 4K Auto-Frame',
    'True 4K Sony sensor webcam with dual noise-canceling mics and privacy shutter.',
    'Instant upgrade over grainy laptop cameras. Built-in HDR light correction keeps you sharp in dim rooms, while the magnetic privacy cover snaps shut in a second.',
    '$58', '$119', '51% OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=4k+streaming+webcam',
    'asset:webcam-4k',
    ARRAY['asset:webcam-4k', 'asset:monitor-lightbar', 'asset:mech-keyboard'],
    54, 61, 7
  ),
  (
    '11111111-1111-4111-8111-111111111101',
    'NitroGaN 100W 4-Port Brick',
    'Pocket-sized foldable GaN charger powering two laptops and two phones together.',
    'Replaces four bulky wall warts with one cool-running Gallium Nitride block. Intelligent power allocation balances up to 100W across 2 USB-C and 2 USB-A ports with over-voltage protection.',
    '$34', '$69', 'HALF OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=100w+gan+4+port+charger',
    'asset:gan-charger',
    ARRAY['asset:gan-charger', 'asset:power-bank', 'asset:usbc-hub'],
    151, 6, 8
  ),

  -- CATEGORY 2: HOME & DESK FINDS (8 CARDS -> SWITCHES TO ZINE-CUTOUT STYLE!)
  (
    '11111111-1111-4111-8111-111111111102',
    'BaristaPress 15-Bar Espresso',
    'Compact manual-gauge espresso machine with stainless portafilter and steam wand.',
    'Pull cafe-grade crema shots on a tiny apartment counter. Features a real-time analog pressure dial, rapid thermoblock preheat in 35 seconds, and a microfoam milk frother.',
    '$119', '$229', '48% OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=compact+espresso+machine+pressure+gauge',
    'asset:espresso-maker',
    ARRAY['asset:espresso-maker', 'asset:pour-over-kettle', 'asset:insulated-tumbler'],
    176, 12, 1
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'GridBox Steel Desk Caddy',
    'Powder-coated modular steel organizer tray with magnetic dividers and pen cups.',
    'Clears desk clutter with crisp architectural lines. Heavy-gauge steel resists tipping, rubber feet protect wood surfaces, and removable bins adapt to notebooks, cables, and tools.',
    '$24', '$48', '50% OFF', 'Wayfair Partner',
    'https://www.wayfair.com/keyword.php?keyword=metal+modular+desk+organizer',
    'asset:desk-organizer',
    ARRAY['asset:desk-organizer', 'asset:desk-clock', 'asset:laptop-stand'],
    88, 10, 2
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'FlipGlow Retro Desk Clock',
    'Oversized neon-digit mechanical flip clock with silent sweep movement.',
    'Bold studio statement piece that reads across the whole room without glaring at night. Powered by USB-C or batteries with weighted anti-slip base and tactile side adjustment wheel.',
    '$32', '$64', 'EDITOR PICK', 'Amazon Deal',
    'https://www.amazon.com/s?k=retro+flip+desk+clock',
    'asset:desk-clock',
    ARRAY['asset:desk-clock', 'asset:monitor-lightbar', 'asset:desk-organizer'],
    134, 15, 3
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'ThermoLock 24oz Tumbler',
    'Double-wall vacuum stainless mug—12 hrs hot, 24 hrs iced, zero leak flip lid.',
    'Cup-holder friendly powder-coated exterior won’t sweat on your desk. Food-grade 18/8 steel interior preserves pure coffee flavor with dishwasher-safe removable gasket lid.',
    '$18', '$36', 'UNDER $20', 'Target Partner',
    'https://www.target.com/s?searchTerm=insulated+stainless+coffee+tumbler',
    'asset:insulated-tumbler',
    ARRAY['asset:insulated-tumbler', 'asset:espresso-maker', 'asset:pour-over-kettle'],
    109, 7, 4
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'PureCore HEPA Room Purifier',
    'True H13 HEPA 360-degree air cleaner for bedrooms up to 500 sq ft at 22dB.',
    'Captures 99.97% of dust, pollen, pet dander, and kitchen smoke in whisper-quiet sleep mode. Tactile top speed dial, filter-life ring, and ultra-low 18W energy draw.',
    '$68', '$129', '47% OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=hepa+air+purifier+bedroom',
    'asset:air-purifier',
    ARRAY['asset:air-purifier', 'asset:desk-clock', 'asset:monitor-lightbar'],
    92, 14, 5
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'HaloBar Monitor Light + Puck',
    'Zero-glare asymmetric LED desk bar with stepless wireless rotary dimmer.',
    'Clamps cleanly onto flat or curved monitors and illuminates only your keyboard and desk—never reflecting on the screen. Dial color temp from 2700K warm to 6500K crisp daylight.',
    '$38', '$75', '49% OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=monitor+light+bar+wireless+controller',
    'asset:monitor-lightbar',
    ARRAY['asset:monitor-lightbar', 'asset:webcam-4k', 'asset:laptop-stand'],
    164, 9, 6
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'PrecisionFlow Gooseneck Kettle',
    '1200W variable-temp pour-over kettle with 1-degree accuracy and hold timer.',
    'Balanced swan spout gives complete pour control for V60 coffee and loose-leaf tea. Heats 0.9L in under 3 minutes with built-in brew stopwatch and 60-minute keep-warm.',
    '$54', '$109', '50% OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=electric+gooseneck+pour+over+kettle',
    'asset:pour-over-kettle',
    ARRAY['asset:pour-over-kettle', 'asset:espresso-maker', 'asset:insulated-tumbler'],
    49, 53, 7
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'ApexAlloy Folding Laptop Stand',
    'CNC-milled aluminum riser lifts laptops 6 inches with ventilated airflow cutouts.',
    'Supports laptops up to 17 inches without wobble while dropping CPU temps via open passive cooling. Silicone contact pads protect finishes and fold flat for travel.',
    '$26', '$52', '50% OFF', 'Amazon Deal',
    'https://www.amazon.com/s?k=aluminum+ergonomic+laptop+stand',
    'asset:laptop-stand',
    ARRAY['asset:laptop-stand', 'asset:usbc-hub', 'asset:desk-organizer'],
    127, 11, 8
  );
