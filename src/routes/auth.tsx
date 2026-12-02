import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/site/Logo";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ next: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Sign in — Optoline" },
      { name: "description", content: "Sign in or create your Optoline account to see your orders." },
      { property: "og:title", content: "Sign in — Optoline" },
      { property: "og:description", content: "Your Optoline account and order history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

async function destination(next?: string) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
  if (isAdmin) return "/admin";
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/admin") ? next : "/account";
}

function AuthPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  const go = async () => {
    const to = await destination(next);
    if (to) navigate({ to, replace: true });
  };

  useEffect(() => { void go(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) { toast.error(error.message === "Invalid login credentials" ? "Wrong email or password" : error.message); return; }
        await go();
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: `${window.location.origin}/auth`, data: { full_name: name.trim(), phone: phone.trim() } },
        });
        if (error) { toast.error(error.message); return; }
        if (data.session) await go();
        else setSent("We sent you an email. Click the link inside to confirm your account, then sign in here.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) { toast.error(error.message); return; }
        setSent("If an account exists for this email, we sent a link to set a new password.");
      }
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Forgot password";
  const sub = mode === "signin" ? "Sign in to see your orders, track deliveries and order faster." : mode === "signup" ? "Save your details and see every order you've placed." : "Enter your email and we'll send you a reset link.";

  return (
    <div className="container-page flex min-h-[70vh] items-center justify-center py-16">
      <div className="w-full max-w-md rounded-3xl border bg-card p-8 shadow-soft">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{sub}</p>
        {sent ? (
          <p className="mt-6 rounded-2xl bg-secondary p-4 text-sm">{sent}</p>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <>
                <div><Label htmlFor="nm">Full name</Label><Input id="nm" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} className="mt-1.5 h-11" /></div>
                <div><Label htmlFor="ph">Phone</Label><Input id="ph" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} placeholder="03XX XXXXXXX" className="mt-1.5 h-11" /></div>
              </>
            )}
            <div><Label htmlFor="em">Email</Label><Input id="em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1.5 h-11" /></div>
            {mode !== "forgot" && (
              <div><Label htmlFor="pw">Password</Label><Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} className="mt-1.5 h-11" /></div>
            )}
            <Button type="submit" variant="hero" size="xl" className="w-full" disabled={busy}>
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
            </Button>
          </form>
        )}
        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
          {mode === "signin" ? (
            <>
              <button onClick={() => { setMode("signup"); setSent(null); }} className="text-primary hover:underline">New here? Create an account</button>
              <button onClick={() => { setMode("forgot"); setSent(null); }} className="text-muted-foreground hover:underline">Forgot password?</button>
            </>
          ) : (
            <button onClick={() => { setMode("signin"); setSent(null); }} className="text-primary hover:underline">Already have an account? Sign in</button>
          )}
        </div>
        <p className="mt-6 text-xs text-muted-foreground">No account? You can still <Link to="/shop" className="text-primary">shop as a guest</Link> and track orders with your tracking ID.</p>
      </div>
    </div>
  );
}
