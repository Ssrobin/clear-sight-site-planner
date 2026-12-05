<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Public shop data (products, site_settings) is read with the browser Supabase client inside TanStack Query `queryOptions` in `src/lib/catalog.ts`; route loaders call `ensureQueryData`. Why: RLS already limits anon reads and one query cache serves SSR and client.
- Product and banner photos live in the private `product-images` bucket and are shown through signed URLs (`withSignedImages`). Why: the workspace blocks public buckets.
- Anonymous visitor actions that need validation (placing orders, owner chat) go through SECURITY DEFINER SQL functions (`place_order`, `start_conversation`, `send_visitor_message`, `get_visitor_messages`), never direct table writes. Why: prices are recalculated server-side and visitors can only read their own chat via its access token.
- Admin pages under `src/routes/_authenticated/admin*` use the browser client with RLS gated by `has_role(auth.uid(), 'admin')`; the first account to sign up becomes admin via a trigger. Why: no service-role code is needed for store management.
- The AI assistant streams from `src/routes/api/chat.ts` → `src/lib/ai/chat.server.ts` and injects the live catalog into its instructions; external hosting tries Groq, Gemini and OpenRouter, while Lovable AI is fallback only when `LOVABLE_API_KEY` exists. Why: the same deployment works on Node hosts without managed Lovable credentials.
- Payments are manual mobile-wallet or cash: the checkout stores a transaction reference and the admin marks payment received. Why: no built-in card provider is available for this seller's country.
- Owner-entered AI keys are AES-GCM encrypted in a no-direct-browser-access table; guarded SQL functions verify the owner for writes and the server-held encryption secret for ciphertext reads, with hosting env keys as decrypt-failure fallback. Why: external Node hosting needs admin-saved keys without a service-role credential.
- Gemini uses its native streaming API with x-goog-api-key; other providers retain compatible streaming and Lovable is the pre-output fallback. Why: native auth supports authorization keys without treating them as bearer tokens.
- Try-on uses product-specific photographic front textures on a Three.js plane with landmark-derived scale, roll, yaw and pitch; owner uploads are signed from private storage. Why: synthetic shape drawings and guessed product matches are not accurate previews.
- Prescription uploads require authenticated owner_id and a user-ID folder, with an order-insert ownership guard; visitor product-image reads require a live catalog/banner reference. Why: private prescriptions and unpublished uploads must not be exposed through bucket-wide permissions.
- External deployment uses the Nitro Node server (`Dockerfile`, `render.yaml`, `/api/health`) and the same managed backend through publishable keys; optional order confirmations call Meta Cloud API and Resend directly with tracking-code-validated, deduplicated SQL claims. Why: Render, Koyeb and Railway need portable startup and notifications without privileged backend credentials.
