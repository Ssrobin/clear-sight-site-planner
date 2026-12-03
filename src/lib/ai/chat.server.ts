import { createOpenAI } from "@ai-sdk/openai";
import { createClient } from "@supabase/supabase-js";
import { RateLimitError, streamResponse } from "@lovable.dev/ai-gateway";
import { convertToModelMessages, createUIMessageStream, createUIMessageStreamResponse, streamText, type UIMessage } from "ai";
import type { Database } from "@/integrations/supabase/types";
import { PROVIDERS } from "./providers";
import { providerKey } from "./credentials.server";
import { streamGemini } from "./gemini.server";


function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}


async function buildInstructions() {
  let catalog = "";
  let shop = "";
  try {
    const sb = publicClient();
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

/** OpenAI-compatible providers the owner can pick in Site settings. Lovable AI is the automatic backup. */
const COMPAT: Record<Exclude<Provider, "lovable">, { url: string; model: string; key: string }> = {
  gemini: { url: "https://generativelanguage.googleapis.com/v1beta/", model: PROVIDERS.gemini.model, key: "GEMINI_API_KEY" },
  groq: { url: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile", key: "GROQ_API_KEY" },
  openrouter: { url: "https://openrouter.ai/api/v1", model: "meta-llama/llama-3.3-70b-instruct:free", key: "OPENROUTER_API_KEY" },
};

async function chosenProvider(): Promise<Provider> {
  try {
    const { data } = await publicClient().from("site_settings").select("ai_provider").eq("id", 1).maybeSingle();
    const p = data?.ai_provider;
    if (p === "gemini" || p === "lovable" || p === "groq" || p === "openrouter") return p;
  } catch (e) {
    console.error("ai provider lookup failed", e);
  }
  return "gemini";
}

function plainText(m: UIMessage) {
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
}

/** Stream text from the chosen provider. Returns false (without writing anything) if it fails before the first word. */
async function tryCompat(provider: Exclude<Provider, "lovable">, instructions: string, messages: UIMessage[], signal: AbortSignal, write: (t: string) => void) {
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
    console.warn(`${provider} unavailable; ${wrote ? "keeping partial response" : "using backup"}`);
    if (signal.aborted) throw new Error("Response stopped");
    if (wrote) throw e;
    return false;
  }
}

async function streamLovable(instructions: string, messages: UIMessage[], write: (t: string) => void) {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions,
    input: messages.map((m) => ({ role: m.role === "user" ? ("user" as const) : ("assistant" as const), content: plainText(m) })).filter((m) => m.content),
  });
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") write(ev.delta);
  }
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
  const [instructions, provider] = await Promise.all([buildInstructions(), chosenProvider()]);
  const stream = createUIMessageStream({
    originalMessages: messages,
    execute: async ({ writer }) => {
      const id = crypto.randomUUID();
      writer.write({ type: "text-start", id });
      const write = (delta: string) => writer.write({ type: "text-delta", id, delta });
      const ok = provider !== "lovable" && (await tryCompat(provider, instructions, messages, request.signal, write));
      if (!ok) await streamLovable(instructions, messages, write);
      writer.write({ type: "text-end", id });
    },
    onError: (error) => {
      console.warn("Assistant response could not complete");
      if (error instanceof RateLimitError) return "Too many questions right now — please wait a moment and try again.";
      return "Sorry, something went wrong. Please try again.";
    },
  });
  return createUIMessageStreamResponse({ stream });
}
