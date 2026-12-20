# WEIVOO AI

AI coding assistant: React + TypeScript frontend and Cloudflare Worker API.

## Local frontend
```bash
npm install
npm run dev
```

The chat sends requests to POST /api/chat. The API is implemented in worker/index.ts.

## Connect an AI provider
The Worker uses an OpenAI-compatible Chat Completions API. Configure these Cloudflare Worker secrets/variables:
- AI_API_KEY — required secret. Add it as a Cloudflare secret; never commit it.
- AI_BASE_URL — optional API base URL; defaults to https://api.openai.com/v1.
- AI_MODEL — optional model ID; defaults to gpt-4o-mini.

Deploy after configuring the secret:
```bash
npx wrangler secret put AI_API_KEY
npx wrangler deploy
```

Never put provider keys in frontend code or commit them to Git.

## API
- GET /api/health — health check.
- POST /api/chat — accepts messages and returns a reply.

## Status
The frontend-to-API integration and secure Worker endpoint are implemented. Live AI replies require a configured provider key and deployed Worker.