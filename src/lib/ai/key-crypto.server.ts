// AES-GCM binds each ciphertext to its provider, with a new nonce on every save.
async function encryptionKey(secret: string) {
  if (!secret) throw new Error("Secure key storage is not configured");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptKey(value: string, provider: string, secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(provider) }, await encryptionKey(secret), new TextEncoder().encode(value));
  return `v1.${btoa(String.fromCharCode(...iv))}.${btoa(String.fromCharCode(...new Uint8Array(encrypted)))}`;
}

export async function decryptKey(value: string, provider: string, secret: string) {
  const [version, nonce, body] = value.split(".");
  if (version !== "v1" || !nonce || !body) throw new Error("Invalid encrypted credential");
  const iv = Uint8Array.from(atob(nonce), (c) => c.charCodeAt(0));
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(provider) }, await encryptionKey(secret), bytes);
  return new TextDecoder().decode(decrypted);
}