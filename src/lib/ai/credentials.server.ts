import { decryptKey } from "./key-crypto.server";
import { PROVIDERS, type KeyProvider } from "./providers";

export async function providerKey(provider: KeyProvider, encryptionSecret: string, environmentKey: string | undefined) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("ai_provider_credentials").select("encrypted_key").eq("provider", provider).maybeSingle();
  if (error) throw new Error("AI credential storage unavailable");
  if (data) return decryptKey(data.encrypted_key, provider, encryptionSecret);
  return environmentKey ?? "";
}

export { PROVIDERS };