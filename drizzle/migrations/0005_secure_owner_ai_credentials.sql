CREATE TABLE public.ai_provider_credentials (provider text PRIMARY KEY CHECK (provider IN ('gemini','groq','openrouter')), encrypted_key text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.ai_provider_credentials TO service_role;
ALTER TABLE public.ai_provider_credentials ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.ai_provider_credentials IS 'Server-only encrypted provider credentials. No browser access; AES-GCM encryption key held in project secrets.';