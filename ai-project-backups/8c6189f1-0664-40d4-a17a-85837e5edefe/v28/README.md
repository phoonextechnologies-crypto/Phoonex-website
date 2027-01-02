# PHOONEX Real Estate — V28 customer chat foundation

V28 adds a first customer-facing AI chat foundation on top of the V27 staff lead desk. V27 source remains preserved.

## Implemented in source
- Customer-facing responsive chat page: `public/chat.html`, `public/chat.css`, `public/chat.js`.
- Public backend routes: `GET /api/public/chat-status` and `POST /api/public/chat`.
- Backend-only OpenAI-compatible AI provider adapter in `backend/src/aiProvider.js`.
- Backend-only Meta WhatsApp Cloud API adapter in `backend/src/whatsappProvider.js`.
- Lead create/update validation schema is included in `backend/src/leadSchema.js`.
- AI chat validates 1–8 user/assistant messages, limits message length, and applies a basic in-process per-IP throttle.
- Provider adapters fail closed when credentials are absent. No secrets are stored in this repository or browser code.

## Required backend environment (customer-owned)
- `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the staff CRM API.
- `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL` for AI responses.
- `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` for the WhatsApp adapter.
- Optional `WHATSAPP_API_VERSION`, default `v21.0`.
- Set `ALLOWED_ORIGINS` to the exact deployed frontend origin(s).

Never put these values in `public/config.js`, GitHub, chat messages or client-side code. The public chat page also requires a deployed backend URL in its public config.

## Remaining before real customer use
- Connect a customer-owned Supabase project and apply reviewed migrations/RLS policies.
- Add public enquiry capture with explicit consent and durable CRM persistence.
- Implement and verify WhatsApp webhook signatures, inbound events, opt-in/consent records, approved templates and delivery-status processing before any automated outbound messages.
- Replace the process-local chat throttle with a shared distributed rate limiter and configure trusted proxy/IP handling.
- Configure real AI/WhatsApp credentials in the customer's backend secret store.
- Deploy backend and frontend, then complete real browser, Auth/RLS and provider end-to-end tests.

## Status
This is a tested-source foundation only after CI and isolated E2B QA pass. It is not yet a live AI chatbot, production CRM integration or working WhatsApp automation. No customer messages are sent by this repository without separately configured credentials and an implemented consent-aware workflow. Deployment and delivery remain subject to Founder approval.
