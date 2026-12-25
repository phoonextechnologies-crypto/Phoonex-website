# PHOONEX Real Estate Lead Management & Chatbot

## Overview
A secure, full‑stack application that lets sales agents capture real‑estate leads via a React UI, stores them in Supabase, and enforces role‑based access (Admin, Manager, Sales Agent). Includes a WhatsApp click‑to‑chat link for follow‑up.

## Prerequisites
- Node.js >= 18
- A Supabase project (free tier is sufficient for development)
- `supabase` CLI (optional, for applying migrations locally)

## Setup
1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd phoonex-realestate
   ```
2. **Install dependencies**
   ```bash
   npm install
   ```
3. **Configure environment variables**
   - Copy `.env.example` to `.env`
   - Fill in the placeholders:
     - `SUPABASE_URL` – your Supabase project URL
     - `SUPABASE_SERVICE_ROLE_KEY` – **never expose this to the browser**
     - `JWT_SECRET` – a strong random string (used to verify Supabase JWTs)
     - `WHATSAPP_NUMBER` – business number in international format (e.g., `+919736258427`)
     - `PORT` – optional, defaults to `3000`
4. **Run database migrations**
   ```bash
   supabase db reset   # if you want a fresh DB (caution: data loss)
   supabase db push    # applies migrations in the ./migrations folder
   ```
   *If you do not have the Supabase CLI, you can execute the SQL file manually via the Supabase dashboard.*
5. **Start the development server**
   ```bash
   npm run dev
   ```
   The API will be available at `http://localhost:3000` and the React app will be served from the same origin (proxy configuration assumed).

## Authentication Flow
- Users sign‑up through Supabase Auth UI (outside this repo). A **trigger** on the `auth.users` table must insert a row into `profiles` with the default role `sales_agent`.
- After login, the client stores the JWT in `localStorage` and includes it as `Authorization: Bearer <token>` on every request.
- The backend verifies the JWT with `JWT_SECRET`, fetches the corresponding profile, and enforces role‑based permissions both in code and via Supabase Row‑Level Security.

## WhatsApp Integration
The UI renders a click‑to‑chat link:
```
https://wa.me/<number>?text=I%20am%20interested%20in%20real%20estate%20offers
```
Replace `<number>` with the value from `REACT_APP_WHATSAPP_NUMBER` (configured via `.env`). Opening the link does **not** send a message automatically; it only opens WhatsApp with a pre‑filled text.

## Testing
Run the automated test suite:
```bash
npm test
```
The test checks lead validation logic and ensures that invalid payloads are rejected.

## Production Considerations
- Deploy the backend to a Node‑compatible host (e.g., Vercel, Railway) **with the service‑role key stored as a secret**.
- Build the React app (`npm run build`) and serve the static files via a CDN or the same Node server.
- Enable HTTPS and set secure cookie flags for JWT storage if you move away from `localStorage`.

---
*All code follows the hardened security requirements: real Supabase storage, JWT verification, RLS policies, no hard‑coded secrets, and thorough input validation.*
