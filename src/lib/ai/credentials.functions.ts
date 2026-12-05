import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PROVIDERS, providerSchema } from "./providers";

async function requireOwner(context: { supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => Promise<{ data: boolean | null; error: unknown }> }; userId: string }) {
  const { data: owner, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || !owner) throw new Error("Forbidden");
}

export const credentialStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireOwner(context);
    const { data, error } = await context.supabase.rpc("owner_ai_credential_status");
    if (error) throw new Error("Cannot load key status");
    return Object.entries(PROVIDERS).map(([provider, cfg]) => ({
      provider,
      configured: data?.some((r) => r.provider === provider) || Boolean(process.env[cfg.env]),
      savedInAdmin: Boolean(data?.some((r) => r.provider === provider)),
    }));
  });

export const saveCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ provider: providerSchema, key: z.string().trim().min(1).max(4096) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireOwner(context);
    const accessSecret = process.env["AI_KEYS_ENCRYPTION_SECRET"] ?? "";
    const { encryptKey } = await import("./key-crypto.server");
    const encrypted = await encryptKey(data.key, data.provider, accessSecret);
    const { error } = await context.supabase.rpc("save_ai_credential", {
      _provider: data.provider,
      _encrypted_key: encrypted,
      _access_secret: accessSecret,
    });
    if (error) throw new Error("Could not save key");
    return { saved: true };
  });

export const removeCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ provider: providerSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await requireOwner(context);
    const { error } = await context.supabase.rpc("remove_ai_credential", { _provider: data.provider });
    if (error) throw new Error("Could not remove key");
    return { removed: true };
  });
