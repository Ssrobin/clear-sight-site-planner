import { z } from "zod";

export const providerSchema = z.enum(["gemini", "groq", "openrouter"]);
export type KeyProvider = z.infer<typeof providerSchema>;
export const PROVIDERS = {
  gemini: { label: "Google Gemini", model: "gemini-3.8-flash", env: "GEMINI_API_KEY" },
  groq: { label: "Groq", model: "llama-3.3-70b-versatile", env: "GROQ_API_KEY" },
  openrouter: { label: "OpenRouter", model: "meta-llama/llama-3.3-70b-instruct:free", env: "OPENROUTER_API_KEY" },
} as const;