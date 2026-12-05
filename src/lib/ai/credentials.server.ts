import { backendPublicClient } from "@/lib/backend-public.server";
import { decryptKey } from "./key-crypto.server";
import { PROVIDERS, type KeyProvider } from "./providers";

/**
 * The database returns ciphertext only when the server proves it holds the
 * internal secret. A missing/old secret must never disable hosting env keys.
 */
export async function providerKey(provider: KeyProvider, encryptionSecret: string, environmentKey: string | undefined) {
  if (encryptionSecret) {
    try {
      const { data, error } = await backendPublicClient().rpc("read_ai_credential", {
        _provider: provider,
        _access_secret: encryptionSecret,
      });
      if (!error && data) return await decryptKey(data, provider, encryptionSecret);
    } catch (error) {
      console.warn(`Saved ${provider} key unavailable; using the hosting environment key`, error instanceof Error ? error.message : "decrypt failed");
    }
  }
  return environmentKey ?? "";
}

export { PROVIDERS };
