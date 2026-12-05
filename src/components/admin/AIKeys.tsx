import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { PROVIDERS, type KeyProvider } from "@/lib/ai/providers";
import { credentialStatus, removeCredential, saveCredential } from "@/lib/ai/credentials.functions";

export function AIKeys() {
  const getStatus = useServerFn(credentialStatus);
  const saveKey = useServerFn(saveCredential);
  const removeKey = useServerFn(removeCredential);
  const qc = useQueryClient();
  const { data, isError } = useQuery({ queryKey: ["owner-ai-keys"], queryFn: () => getStatus() });
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const change = async (provider: KeyProvider, remove = false) => {
    setBusy(provider);
    try {
      if (remove) await removeKey({ data: { provider } });
      else await saveKey({ data: { provider, key: values[provider] ?? "" } });
      setValues((v) => ({ ...v, [provider]: "" }));
      await qc.invalidateQueries({ queryKey: ["owner-ai-keys"] });
      toast.success(remove ? "Admin key removed" : "API key securely saved");
    } catch { toast.error("Could not update key. Please try again."); }
    finally { setBusy(null); }
  };
  return <section className="mt-6 border-t pt-5">
    <h2 className="flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4" /> Provider API keys</h2>
    {isError && <p className="mt-2 text-sm text-destructive">Key status could not be loaded.</p>}
    <div className="mt-4 space-y-5">
      {(Object.keys(PROVIDERS) as KeyProvider[]).map((p) => {
        const status = data?.find((s) => s.provider === p);
        return <div key={p}>
          <div className="flex items-center justify-between gap-3"><Label htmlFor={`key-${p}`}>{PROVIDERS[p].label}</Label><span className="text-xs text-muted-foreground">{status ? status.configured ? "Key configured" : "No key configured" : "Checking…"}</span></div>
          <div className="mt-2 flex gap-2">
            <Input id={`key-${p}`} type="password" autoComplete="new-password" value={values[p] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [p]: e.target.value }))} placeholder={status?.configured ? "Enter replacement API key" : "Enter API key"} />
            <Button type="button" variant="outline" disabled={Boolean(busy) || !values[p]?.trim()} onClick={() => change(p)} aria-label={`Save ${PROVIDERS[p].label} key`} title="Save key"><Save className="h-4 w-4" /></Button>
            {status?.savedInAdmin && <Button type="button" variant="ghost" disabled={Boolean(busy)} onClick={() => { if (window.confirm("Remove the admin key? A project secret, if set, will be used instead.")) void change(p, true); }} aria-label={`Remove ${PROVIDERS[p].label} key`} title="Remove admin key"><Trash2 className="h-4 w-4" /></Button>}
          </div>
        </div>;
      })}
    </div>
    <p className="mt-3 text-xs text-muted-foreground">Lovable AI needs no key. Saved keys are never displayed. External hosting needs the same AI_KEYS_ENCRYPTION_SECRET; if a saved key cannot be decrypted, the hosting environment key is used.</p>
  </section>;
}