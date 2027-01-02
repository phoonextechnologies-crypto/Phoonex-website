# PHOONEX Real Estate — V28 integration foundation

V28 starts the customer chatbot and WhatsApp integration layer while preserving V27.

## Added in this foundation
- Backend-only OpenAI-compatible AI provider adapter in `backend/src/aiProvider.js`.
- Backend-only Meta WhatsApp Cloud API adapter in `backend/src/whatsappProvider.js`.
- Both adapters fail closed when credentials are absent. No secrets are stored in this repository or browser code.
- AI requests are bounded to 12 conversation messages, 1,500 characters each and 500 output tokens.
- WhatsApp messages are limited to 1,000 characters and E.164-style recipient numbers.

## Required backend environment (customer-owned)
- `AI_BASE_URL`: provider's OpenAI-compatible API base URL.
- `AI_API_KEY`: private provider key.
- `AI_MODEL`: provider model identifier.
- `WHATSAPP_ACCESS_TOKEN`: Meta Cloud API access token.
- `WHATSAPP_PHONE_NUMBER_ID`: Meta phone number ID.
- Optional `WHATSAPP_API_VERSION`, default `v21.0`.

Never put these values in `public/config.js`, GitHub, chat messages or client-side code.

## Not yet implemented / not production-ready
- HTTP routes and customer-facing chat widget.
- Public enquiry capture and CRM persistence.
- WhatsApp webhook verification, consent/opt-in, approved templates and delivery-status processing.
- Per-IP distributed rate limiting, abuse protection and observability.
- Real customer Supabase/Auth integration, deployment and end-to-end tests.

These adapter modules are an initial V28 foundation, not a completed chatbot or working WhatsApp integration. V27 remains unchanged.
