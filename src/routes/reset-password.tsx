import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Set a new password — Optoline" }, { name: "description", content: "Securely reset your Optoline account password." }, { property: "og:title", content: "Reset Password — Optoline" }, { property: "og:description", content: "Securely reset your Optoline password." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true); });
    if (window.location.hash.includes("type=recovery")) setReady(true);
    supabase.auth.getSession().then(({ data: s }) => { if (s.session) setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Password updated");
    navigate({ to: "/account", replace: true });
  };

  return (
    <div className="container-page flex min-h-[60vh] items-center justify-center py-16">
      <form onSubmit={save} className="w-full max-w-md space-y-4 rounded-3xl border bg-card p-8">
        <h1 className="text-2xl font-bold">Set a new password</h1>
        {!ready ? (
          <p className="text-sm text-muted-foreground">Open this page from the link in your email.</p>
        ) : (
          <>
            <div><Label htmlFor="np">New password</Label><Input id="np" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5 h-11" /></div>
            <Button type="submit" variant="hero" size="xl" className="w-full" disabled={busy}>{busy ? "Saving…" : "Save password"}</Button>
          </>
        )}
      </form>
    </div>
  );
}
