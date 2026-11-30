import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { ArrowLeft, KeyRound, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Admin Sign In — SAVERS HAVEN" },
      { name: "description", content: "Sign in to manage Savers Haven products and categories." },
      { property: "og:title", content: "Admin Sign In — SAVERS HAVEN" },
      { property: "og:description", content: "Sign in to manage Savers Haven deals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

type AuthMode = "signin" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void navigate({ to: "/admin" });
      }
    });
  }, [navigate]);

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setResetSent(true);
        toast.success("Password reset link sent.");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setConfirmationEmail(email.trim());
        } else {
          void navigate({ to: "/admin" });
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        void navigate({ to: "/admin" });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Authentication failed";
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOAuth(provider: "google" | "lovable") {
    setErrorMsg(null);
    window.sessionStorage.setItem("sh_post_auth", "/admin");
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      window.sessionStorage.removeItem("sh_post_auth");
      setErrorMsg(result.error.message || "Sign-in failed. Please try again.");
      return;
    }
    if (result.redirected) return;
    window.sessionStorage.removeItem("sh_post_auth");
    void navigate({ to: "/admin" });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-yellow p-4 brutal-dots">
      <div className="w-full max-w-md bg-paper brutal-border-thick brutal-shadow-lg">
        <div className="flex items-center justify-between border-b-4 border-ink bg-ink px-5 py-4 text-brand-yellow">
          <span className="font-display text-xl uppercase">SAVERS HAVEN // ADMIN</span>
          <Link
            to="/"
            className="inline-flex items-center gap-1 font-mono text-xs font-bold uppercase text-paper hover:text-brand-lime"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Store
          </Link>
        </div>

        <div className="space-y-5 p-6">
          {confirmationEmail ? (
            <div className="space-y-4 bg-brand-lime p-4 brutal-border">
              <div className="flex items-center gap-2 font-display text-lg uppercase">
                <MailCheck className="h-5 w-5" />
                Check your email
              </div>
              <p className="text-sm font-semibold">
                We sent a confirmation link to <span className="font-mono">{confirmationEmail}</span>
                . Click it to verify your account, then sign in here.
              </p>
              <Button
                type="button"
                variant="brutalBlack"
                className="w-full"
                onClick={() => {
                  setConfirmationEmail(null);
                  setMode("signin");
                }}
              >
                Back to Sign In
              </Button>
            </div>
          ) : resetSent ? (
            <div className="space-y-4 bg-brand-cyan p-4 brutal-border">
              <div className="flex items-center gap-2 font-display text-lg uppercase">
                <KeyRound className="h-5 w-5" />
                Reset Link Sent
              </div>
              <p className="text-sm font-semibold">
                Check your inbox for a password reset link.
              </p>
              <Button
                type="button"
                variant="brutalBlack"
                className="w-full"
                onClick={() => {
                  setResetSent(false);
                  setMode("signin");
                }}
              >
                Back to Sign In
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={mode === "signin" ? "brutalYellow" : "outline"}
                  onClick={() => {
                    setMode("signin");
                    setErrorMsg(null);
                  }}
                >
                  Sign In
                </Button>
                <Button
                  type="button"
                  variant={mode === "signup" ? "brutalPink" : "outline"}
                  onClick={() => {
                    setMode("signup");
                    setErrorMsg(null);
                  }}
                >
                  Create Account
                </Button>
              </div>

              {errorMsg ? (
                <div className="bg-brand-pink p-3 font-mono text-xs font-bold text-paper brutal-border">
                  {errorMsg}
                </div>
              ) : null}

              {mode !== "forgot" ? (
                <div className="space-y-2.5">
                  <Button
                    type="button"
                    variant="google"
                    className="h-11 w-full justify-center"
                    style={{ fontFamily: '"Google Sans", var(--font-sans)' }}
                    onClick={() => void handleOAuth("google")}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      width="18"
                      height="18"
                      aria-hidden="true"
                      className="h-[18px] w-[18px] shrink-0"
                    >
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                    Continue with Google
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full justify-center"
                    onClick={() => void handleOAuth("lovable")}
                  >
                    <LovableMark className="h-[18px] w-[18px]" />
                    Continue with Lovable
                  </Button>

                  <div className="relative py-2 text-center">
                    <span className="absolute inset-x-0 top-1/2 border-t-2 border-ink" />
                    <span className="relative bg-paper px-3 font-mono text-xs font-bold uppercase">
                      OR EMAIL
                    </span>
                  </div>
                </div>
              ) : null}

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="auth-email" className="font-mono text-xs font-bold uppercase">
                    Email Address
                  </Label>
                  <Input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="brutal-border bg-paper"
                    required
                  />
                </div>

                {mode !== "forgot" ? (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="auth-password"
                      className="font-mono text-xs font-bold uppercase"
                    >
                      Password
                    </Label>
                    <Input
                      id="auth-password"
                      type="password"
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="brutal-border bg-paper"
                      required
                    />
                  </div>
                ) : null}

                <Button
                  type="submit"
                  variant="brutalBlack"
                  size="lg"
                  className="w-full"
                  disabled={submitting}
                >
                  {submitting
                    ? "Please wait..."
                    : mode === "forgot"
                      ? "Send Reset Link"
                      : mode === "signup"
                        ? "Create Admin Account"
                        : "Sign In"}
                </Button>
              </form>

              <div className="text-center">
                {mode === "signin" ? (
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="cursor-pointer font-mono text-xs font-bold uppercase underline underline-offset-4 hover:text-brand-pink"
                  >
                    Forgot your password?
                  </button>
                ) : mode === "forgot" ? (
                  <button
                    type="button"
                    onClick={() => setMode("signin")}
                    className="cursor-pointer font-mono text-xs font-bold uppercase underline underline-offset-4"
                  >
                    Back to sign in
                  </button>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}