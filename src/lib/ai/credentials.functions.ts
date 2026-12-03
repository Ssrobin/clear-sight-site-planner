import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PROVIDERS, providerSchema } from "./providers";

export const credentialStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: owner, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (error || !owner) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error: readError } = await supabaseAdmin.from("ai_provider_credentials").select("provider");
    if (readError) throw new Error("Cannot load key status");
    return Object.entries(PROVIDERS).map(([provider, cfg]) => ({ provider, configured: data?.some((r) => r.provider === provider) || Boolean(process.env[cfg.env]), savedInAdmin: Boolean(data?.some((r) => r.provider === provider)) }));
  });

export const saveCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ provider: providerSchema, key: z.string().trim().min(1).max(4096) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: owner, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (error || !owner) throw new Error("Forbidden");
    const { encryptKey } = await import("./key-crypto.server");
    const encrypted = await encryptKey(data.key, data.provider, process.env["AI_KEYS_ENCRYPTION_SECRET"] ?? "");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: writeError } = await supabaseAdmin.from("ai_provider_credentials").upsert({ provider: data.provider, encrypted_key: encrypted, updated_at: new Date().toISOString() });
    if (writeError) throw new Error("Could not save key");
    return { saved: true };
  });

export const removeCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ provider: providerSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: owner, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (error || !owner) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: deleteError } = await supabaseAdmin.from("ai_provider_credentials").delete().eq("provider", data.provider);
    if (deleteError) throw new Error("Could not remove key");
    return { removed: true };
  });