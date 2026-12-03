import { z } from "zod";
import { PROVIDERS } from "./providers";

const chunkSchema = z.object({
  candidates: z.array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })) }).optional() })).optional(),
  error: z.object({ status: z.string().optional() }).optional(),
});

export function geminiText(json: unknown) {
  const chunk = chunkSchema.parse(json);
  if (chunk.error) throw new Error("Google could not complete the response");
  return (chunk.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
}

export async function streamGemini(apiKey: string, instructions: string, messages: { role: string; content: string }[], signal: AbortSignal, write: (text: string) => void) {
  // Native header supports standard and authorization (AQ) keys, never bearer tokens.
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${PROVIDERS.gemini.model}:streamGenerateContent?alt=sse`, {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: instructions }] }, contents: messages.filter((m) => m.content).map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] })) }),
  });
  if (!response.ok || !response.body) throw new Error(`Google request failed (${response.status})`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const consume = (line: string) => {
    if (!line.startsWith("data:")) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    const text = geminiText(JSON.parse(payload));
    if (text) write(text);
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let end = buffer.indexOf("\n");
      while (end >= 0) { consume(buffer.slice(0, end).trimEnd()); buffer = buffer.slice(end + 1); end = buffer.indexOf("\n"); }
      if (done) { if (buffer.trim()) consume(buffer.trim()); break; }
    }
  } finally { reader.releaseLock(); }
}