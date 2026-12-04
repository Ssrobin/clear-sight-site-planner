import { describe, expect, it } from "vitest";
import { encryptKey, decryptKey } from "./key-crypto.server";
import { geminiText, streamGemini } from "./gemini.server";
import { vi } from "vitest";

describe("secure provider keys", () => {
  it("encrypts and restores a credential without storing plaintext", async () => {
    const encrypted = await encryptKey("test-credential", "gemini", "test-encryption-secret");
    expect(encrypted).not.toContain("test-credential");
    expect(await decryptKey(encrypted, "gemini", "test-encryption-secret")).toBe("test-credential");
  });
  it("cannot decrypt a key under another provider", async () => {
    const encrypted = await encryptKey("test-credential", "gemini", "test-encryption-secret");
    await expect(decryptKey(encrypted, "groq", "test-encryption-secret")).rejects.toThrow();
  });
  it("uses native header authentication and the current Gemini model", async () => {
    const fakeFetch = vi.fn().mockResolvedValue(new Response('data: {"candidates":[{"content":{"parts":[{"text":"Ready"}]}}]}\n\n', { status: 200 }));
    vi.stubGlobal("fetch", fakeFetch);
    const write = vi.fn();
    try {
      await streamGemini("test-authorization-key", "Help the customer", [{ role: "user", content: "Hello" }], new AbortController().signal, write);
      expect(fakeFetch.mock.calls[0]?.[0]).toContain("gemini-3.8-flash:streamGenerateContent");
      const options = fakeFetch.mock.calls[0]?.[1] as RequestInit;
      expect(new Headers(options.headers).get("x-goog-api-key")).toBe("test-authorization-key");
      expect(new Headers(options.headers).has("Authorization")).toBe(false);
      expect(write).toHaveBeenCalledWith("Ready");
    } finally { vi.unstubAllGlobals(); }
  });
  it("does not expose Gemini thinking text", () => {
    expect(geminiText({ candidates: [{ content: { parts: [{ text: "hidden", thought: true }, { text: "answer" }] } }] })).toBe("answer");
  });
});