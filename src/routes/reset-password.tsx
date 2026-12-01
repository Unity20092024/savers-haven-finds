import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset Password — SAVERS HAVEN" },
      { name: "description", content: "Set a new password for your Savers Haven account." },
      { property: "og:title", content: "Reset Password — SAVERS HAVEN" },
      { property: "og:description", content: "Set a new password for Savers Haven." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes("type=recovery")) {
      setReady(true);
    }
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        setReady(true);
      }
    });
    void supabase.auth.getSession().then(({ data: sessionData }) => {
      if (sessionData.session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Password updated!");
      void navigate({ to: "/admin" });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-cyan p-4 brutal-dots">
      <div className="w-full max-w-md bg-paper brutal-border-thick brutal-shadow-lg">
        <div className="border-b-4 border-ink bg-ink px-5 py-4 text-brand-yellow">
          <h1 className="font-display text-xl uppercase">Reset Password</h1>
        </div>
        <div className="space-y-4 p-6">
          {!ready ? (
            <div className="space-y-3">
              <p className="text-sm font-semibold">
                Open this page from the password reset email link to set a new password.
              </p>
              <Button asChild variant="brutalYellow" className="w-full">
                <Link to="/auth">Back to Sign In</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg ? (
                <div className="bg-brand-pink p-3 font-mono text-xs font-bold text-paper brutal-border">
                  {errorMsg}
                </div>
              ) : null}
              <div className="space-y-1.5">
                <Label htmlFor="new-pw" className="font-mono text-xs font-bold uppercase">
                  New Password
                </Label>
                <Input
                  id="new-pw"
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="brutal-border bg-paper"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-pw" className="font-mono text-xs font-bold uppercase">
                  Confirm New Password
                </Label>
                <Input
                  id="confirm-pw"
                  type="password"
                  minLength={6}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="brutal-border bg-paper"
                  required
                />
              </div>
              <Button type="submit" variant="brutalBlack" className="w-full" disabled={submitting}>
                {submitting ? "Updating..." : "Save New Password"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
