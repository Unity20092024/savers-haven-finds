import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { authorizeDotPreview } from "@/lib/dot-experience";

export function DotPreviewGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [mounted, setMounted] = useState(false);
  const isAuth = pathname === "/auth" || pathname === "/reset-password";
  useEffect(() => setMounted(true), []);

  const access = useQuery({
    queryKey: ["dot-preview-access"],
    enabled: mounted && !isAuth,
    retry: false,
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return "guest";
      return (await authorizeDotPreview()) ? "allowed" : "denied";
    },
  });

  return (
    <div className="dot-experience">
      {isAuth || access.data === "allowed" ? (
        children
      ) : (
        <main className="dot-preview-gate">
          <p className="dot-gate-mark">Savers Haven</p>
          <h1>Design preview</h1>
          {access.isPending ? (
            <p role="status">Checking your preview access…</p>
          ) : access.isError ? (
            <button type="button" className="dot-gate-button" onClick={() => void access.refetch()}>
              Try again
            </button>
          ) : access.data === "denied" ? (
            <>
              <p role="alert">This preview is available to Savers Haven administrators.</p>
              <button
                type="button"
                className="dot-gate-button"
                onClick={() => void supabase.auth.signOut()}
              >
                Switch account
              </button>
            </>
          ) : (
            <Link to="/auth" search={{ next: "/" }} className="dot-gate-button">
              Sign in to preview
            </Link>
          )}
        </main>
      )}
    </div>
  );
}
