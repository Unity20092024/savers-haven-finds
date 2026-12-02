-- The caller can already read their own user_roles rows through RLS.
-- Run the role lookup with the caller's privileges.
ALTER FUNCTION public.has_role(uuid, public.app_role) SECURITY INVOKER;
