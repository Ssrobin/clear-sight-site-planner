# Optoline書き

Modern online optical shop for families and everyday wearers: glasses, lenses, customer accounts, order tracking, photographic virtual try-on, AI shopping help, owner chat and an owner dashboard.

- Lovable site: https://optoline.lovable.app
- External deployment example: https://robin-i77s.onrender.com/
- **Render / Koyeb / Railway Roman Urdu setup:** [HOSTING-URDU.md](./HOSTING-URDU.md)

## Development

```sh
bun install
bun run dev
```

## Production Node server

```sh
bun install --frozen-lockfile
bun run build
bun run start
```

The server listens on `HOST` and `PORT` (default port 3000). A Docker deployment can use the included `Dockerfile`; health checks are available at `/api/health`.

External hosting uses the same Lovable Cloud backend through publishable credentials. A service-role key is not required. External AI backups are Groq, Gemini and OpenRouter; Lovable AI is used only when its managed key is present.

This project was built with [Lovable](https://lovable.dev).
