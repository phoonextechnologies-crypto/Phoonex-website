# PHOONEX Real Estate — V28 customer assistant foundation

V28 preserves V27 and adds a separate customer-facing chat page at `public/chat.html`.

## Added
- Public chat UI with mobile layout and bounded conversation history.
- `POST /api/public/chat` backend route wired to the backend-only AI provider adapter.
- `GET /api/public/chat-status` readiness endpoint.
- Basic in-process per-IP request limit (10 messages/minute per server process).
- Provider credentials remain backend-only; the browser receives no AI key.

## Configuration
Set `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `ALLOWED_ORIGINS` in the deployed backend environment. Set `public/config.js` `apiBaseUrl` to that backend URL. Never put secret keys in browser config or GitHub.

## Limitations / next gates
- Chat messages are not persisted and no CRM lead is created by this page yet.
- Rate limiting is in-memory and per process; production needs a shared limiter and trusted proxy configuration.
- No WhatsApp webhook/consent/template/status flow is wired to routes yet.
- AI provider has not been configured or exercised against a real account.
- Customer Auth/RLS and production database integration have not been tested.
- Do not deploy this as production-ready until the remaining gates are completed.
