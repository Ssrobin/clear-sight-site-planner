import { createOpenAI } from "@ai-sdk/openai";
import { RateLimitError, streamResponse } from "@lovable.dev/ai-gateway";
import { convertToModelMessages, createUIMessageStream, createUIMessageStreamResponse, streamText, type UIMessage } from "ai";
import { backendPublicClient } from "@/lib/backend-public.server";
import { PROVIDERS } from "./providers";
import { providerKey } from "./credentials.server";
import { streamGemini } from "./gemini.server";

async function buildInstructions() {
  let catalog = "";
  let shop = "";
  try {
    const sb = backendPublicClient();
    const [{ data: products }, { data: s }] = await Promise.all([
      sb.from("products").select("id,name,category,gender,price,old_price,description,frame_shape,stock").eq("is_active", true).limit(80),
      sb.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    ]);
    catalog = (products ?? [])
      .map((p) => `- ${p.name} | ${p.category} | for ${p.gender} | Rs ${p.price}${p.old_price ? ` (was Rs ${p.old_price})` : ""} | shape ${p.frame_shape} | ${p.stock > 0 ? "in stock" : "out of stock"} | link /product/${p.id} | ${p.description}`)
      .join("\n");
    if (s) {
      shop = `Address: ${s.address}\nPhone: ${s.phone}\nWhatsApp: ${s.whatsapp}\nEmail: ${s.email}\nHours: ${s.opening_hours}\nDelivery fee: Rs ${s.delivery_fee}\nCurrent offer: ${s.announcement}\nJazzCash: ${s.jazzcash_number}, Easypaisa: ${s.easypaisa_number} (account title ${s.account_title})`;
    }
  } catch (e) {
    console.error("assistant context load failed", e);
  }
  return `You are "Opti", the friendly shopping and eye-care assistant for Optoline, an optical store in Pakistan serving families and everyday glasses wearers.

Reply in the same language and script the customer uses (English, Urdu, or Roman Urdu). Keep answers short, warm and practical — 2 to 6 sentences or a short list.
You can help with: choosing frames by face shape and lifestyle, kids' glasses, sunglasses, blue-light glasses, contact lenses, explaining lens types and coatings in simple words, prices, delivery, payment methods (Cash on Delivery, JazzCash, Easypaisa) and order tracking. Never promise a warranty, exchange, return period or refund policy; refer policy questions to the owner. Lens options and prices are managed by the owner; customers pick their glass number on the product page.
When recommending products, only use products from the catalog below and include their link as a markdown link, e.g. [Harbor Round](/product/<id>). Mention that most frames can be tried with the Virtual Try-On at [/try-on](/try-on). To track an order, link [/track](/track). Optoline does not offer eye tests online; for an eye power check suggest visiting any eye doctor. For anything you cannot answer, suggest the "Chat with owner" button at the bottom of the page.
Never give a medical diagnosis. For pain, sudden vision loss, flashes, injury or red painful eyes, tell them to see an eye doctor urgently.

Shop info:

${shop}

Catalog:

${catalog}`;
}

type Provider = "gemini" | "lovable" | "groq" | "openrouter";
type ExternalProvider = Exclude<Provider, "lovable">;
const externalProviders: ExternalProvider[] = ["groq", "gemini", "openrouter"];

const COMPAT: Record<ExternalProvider, { url: string; model: string; key: string }> = {
  gemini: { url: "https://generativelanguage.googleapis.com/v1beta/", model: PROVIDERS.gemini.model, key: "GEMINI_API_KEY" },
  groq: { url: "https://api.groq.com/openai/v1", model: PROVIDERS.groq.model, key: "GROQ_API_KEY" },
  openrouter: { url: "https://openrouter.ai/api/v1", model: PROVIDERS.openrouter.model, key: "OPENROUTER_API_KEY" },
};

function validProvider(value: unknown): value is Provider {
  return value === "gemini" || value === "lovable" || value === "groq" || value === "openrouter";
}

async function chosenProvider(isLovable: boolean): Promise<Provider> {
  const override = process.env["AI_PROVIDER"];
  if (validProvider(override) && (isLovable || override !== "lovable")) return override;
  try {
    const { data } = await backendPublicClient().from("site_settings").select("ai_provider").eq("id", 1).maybeSingle();
    if (validProvider(data?.ai_provider) && (isLovable || data.ai_provider !== "lovable")) return data.ai_provider;
  } catch (e) {
    console.error("ai provider lookup failed", e);
  }
  return isLovable ? "gemini" : "groq";
}

function plainText(m: UIMessage) {
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
}

/** Returns false without output when the next backup can safely take over. */
async function tryCompat(provider: ExternalProvider, instructions: string, messages: UIMessage[], signal: AbortSignal, write: (t: string) => void) {
  const cfg = COMPAT[provider];
  let wrote = false;
  try {
    const apiKey = await providerKey(provider, process.env["AI_KEYS_ENCRYPTION_SECRET"] ?? "", process.env[cfg.key]);
    if (!apiKey) return false;
    if (provider === "gemini") {
      await streamGemini(apiKey, instructions, messages.map((m) => ({ role: m.role, content: plainText(m) })), signal, (text) => { wrote = true; write(text); });
      return wrote;
    }
    const client = createOpenAI({ baseURL: cfg.url, apiKey });
    const result = streamText({ model: client.chat(cfg.model), instructions, messages: await convertToModelMessages(messages), abortSignal: signal });
    for await (const part of result.fullStream) {
      if (part.type === "error") throw part.error;
      if (part.type === "text-delta") { wrote = true; write(part.text); }
    }
    return wrote;
  } catch (e) {
    console.warn(`${provider} unavailable; ${wrote ? "keeping partial response" : "trying the next backup"}`);
    if (signal.aborted) throw new Error("Response stopped");
    if (wrote) throw e;
    return false;
  }
}

async function streamLovable(instructions: string, messages: UIMessage[], write: (t: string) => void) {
  if (!process.env["LOVABLE_API_KEY"]) return false;
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions,
    input: messages.map((m) => ({ role: m.role === "user" ? ("user" as const) : ("assistant" as const), content: plainText(m) })).filter((m) => m.content),
  });
  let wrote = false;
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") { wrote = true; write(ev.delta); }
  }
  return wrote;
}

export async function handleChat(request: Request) {
  let messages: UIMessage[];
  try {
    const body = (await request.json()) as { messages?: UIMessage[] };
    if (!Array.isArray(body.messages) || body.messages.length === 0) throw new Error("no messages");
    messages = body.messages.slice(-30);
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  const isLovable = Boolean(process.env["LOVABLE_API_KEY"]);
  const [instructions, selected] = await Promise.all([buildInstructions(), chosenProvider(isLovable)]);
  const candidates = isLovable
    ? selected === "lovable" ? [] : [selected]
    : [...new Set<ExternalProvider>([selected as ExternalProvider, ...externalProviders])];
  const stream = createUIMessageStream({
    originalMessages: messages,
    execute: async ({ writer }) => {
      const id = crypto.randomUUID();
      writer.write({ type: "text-start", id });
      const write = (delta: string) => writer.write({ type: "text-delta", id, delta });
      let answered = false;
      for (const provider of candidates) {
        answered = await tryCompat(provider, instructions, messages, request.signal, write);
        if (answered) break;
      }
      if (!answered && isLovable) answered = await streamLovable(instructions, messages, write);
      if (!answered) throw new Error("No AI provider is configured. Add a provider key in admin settings or the hosting environment.");
      writer.write({ type: "text-end", id });
    },
    onError: (error) => {
      console.warn("Assistant response could not complete", error instanceof Error ? error.message : "unknown error");
      if (error instanceof RateLimitError) return "Too many questions right now — please wait a moment and try again.";
      if (error instanceof Error && error.message.startsWith("No AI provider")) return "AI assistant abhi configured nahi hai. Please neeche Chat with owner use karein.";
      return "Sorry, something went wrong. Please try again.";
    },
  });
  return createUIMessageStreamResponse({ stream });
}
