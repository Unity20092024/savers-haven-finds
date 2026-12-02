-- Keep internal notes readable only through the administrator-checked server.
REVOKE SELECT ON TABLE public.retailers FROM anon, authenticated;
GRANT SELECT (id, name, slug, website_url, affiliate_program, is_active, created_at, updated_at)
  ON TABLE public.retailers TO anon, authenticated;
