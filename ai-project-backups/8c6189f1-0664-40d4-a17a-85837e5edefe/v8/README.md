# PHOONEX Real Estate Lead Chatbot

## Overview
A full‑stack application that lets real‑estate teams qualify buyers via an AI‑style chatbot, store leads in Supabase, and manage them through a role‑based admin dashboard. WhatsApp click‑to‑chat links are generated for follow‑up.

## Tech Stack
- **Backend**: Node.js, Express, Supabase service‑role client
- **Frontend**: React + Vite
- **Database**: Supabase Postgres with Row Level Security (RLS)
- **Auth**: Supabase Auth + JWT middleware

## Prerequisites
- Node.js >= 18
- A Supabase project (free tier is fine)
- `supabase` CLI (optional, for applying migrations locally)

## Setup
1. **Clone the repo**
   ```bash
   git clone <repo-url>
   cd phoonex-realtime-lead-chatbot
   ```
2. **Install dependencies**
   ```bash
   npm install
   cd src/frontend && npm install && cd ../../
   ```
3. **Configure environment**
   - Copy `.env.example` to `.env`
   - Fill in the placeholders with values from your Supabase project:
     - `SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY` (server‑side only!)
     - `SUPABASE_ANON_KEY`
     - `JWT_SECRET` – a strong random string
     - `WHATSAPP_BUSINESS_NUMBER` – e.g. `+919736258427`
   - In `src/frontend/.env` (create it) set:
     ```
     VITE_SUPABASE_URL=your-supabase-url
     VITE_SUPABASE_ANON_KEY=your-anon-key
     VITE_API_URL=http://localhost:4000
     VITE_WHATSAPP_NUMBER=+1234567890
     ```
4. **Run Supabase migrations** (requires Supabase CLI)
   ```bash
   supabase db reset   # optional – clears local dev DB
   supabase db push    # applies the SQL in supabase/migrations
   ```
   The migration creates `profiles` and `leads` tables and the necessary RLS policies.
5. **Start development servers**
   ```bash
   npm run dev
   ```
   - Backend runs on `http://localhost:4000`
   - Frontend runs on `http://localhost:5173`

## Authentication Flow
- Users sign‑in via Supabase email OTP (demo button uses a placeholder email).
- After login Supabase returns a JWT; the frontend sends it as a `Bearer` token to the backend.
- Backend verifies the token with `JWT_SECRET` and extracts `sub` (user id) and `role` (stored in `profiles`).
- All protected routes require this middleware; database RLS enforces row‑level permissions.

## Role Definitions
| Role | Permissions |
|------|--------------|
| **admin** | Full CRUD on any lead, can assign agents |
| **manager** | Read all leads, update `status` and assign agents |
| **sales_agent** | Create leads, read & update only leads where `assigned_agent` equals their user id |

## WhatsApp Integration
A click‑to‑chat link is generated using the `WHATSAPP_BUSINESS_NUMBER` env variable. The link opens WhatsApp Web or the mobile app; no messages are sent automatically.

## Testing Checklist
- [ ] Verify Supabase tables and RLS policies are applied (`supabase db remote status`).
- [ ] Register three test users with roles admin, manager, sales_agent (populate `profiles.role` manually via Supabase dashboard).
- [ ] Confirm JWT is issued and backend rejects requests with missing/invalid token.
- [ ] As **admin**, create a lead, read it, update any field, delete (if you add delete endpoint).
- [ ] As **manager**, ensure you can read all leads and only update `status`/`assigned_agent`.
- [ ] As **sales_agent**, verify you can only see leads where `assigned_agent` matches your user id.
- [ ] Test the React UI: login, create lead, view list, see WhatsApp link.
- [ ] Attempt to bypass role checks by modifying the JWT payload on the client – backend must still reject.
- [ ] Check that no service‑role key is exposed in the built frontend bundle.

## Pending Decisions
- Source of actual property listings (currently the chatbot only qualifies leads; property data integration is out of scope for this MVP).

## License
MIT
