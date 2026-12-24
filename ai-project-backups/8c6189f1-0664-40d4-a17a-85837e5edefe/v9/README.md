# PHOONEX Real Estate Lead Chatbot

## Overview
A secure, Supabase‑backed backend that stores qualified real‑estate leads, enforces role‑based access (Admin, Manager, Sales Agent) and provides a simple REST API for a future AI chatbot and admin dashboard.

## Prerequisites
- Node.js >= 18
- A Supabase project (free tier is sufficient for development)
- `supabase` CLI (optional, for applying migrations locally)

## Setup
1. **Clone the repository**
   ```bash
   git clone <repo‑url>
   cd phoonex-realtime-lead-chatbot
   ```
2. **Install dependencies**
   ```bash
   npm install
   ```
3. **Create a `.env` file** based on `.env.example` and fill in the placeholders:
   - `SUPABASE_URL` – your Supabase project URL
   - `SUPABASE_ANON_KEY` – public anon key (used by any client you may build later)
   - `SUPABASE_SERVICE_ROLE_KEY` – **server‑only** key with full DB rights
   - `JWT_SECRET` – a strong random string (used to verify Supabase JWTs)
   - `WHATSAPP_BUSINESS_NUMBER` – e.g. `+919736258427`
4. **Run database migrations** (requires Supabase CLI):
   ```bash
   supabase db reset   # creates a fresh local DB (optional)
   supabase db push    # applies the SQL in supabase/migrations/
   ```
   If you prefer the Supabase dashboard, copy the contents of `supabase/migrations/20231101_create_schema.sql` into a new migration and apply it.
5. **Start the server**
   ```bash
   npm run dev   # uses nodemon for hot reload
   ```
   The API will be reachable at `http://localhost:4000/api`.

## API Endpoints
| Method | Path | Role Access | Description |
|--------|------|-------------|-------------|
| `POST /api/leads` | Create a new lead | Admin, Manager | Body: `{name,email,phone,budget?,location?,assigned_agent?}` |
| `GET /api/leads` | List leads | Admin, Manager (all), Sales Agent (own only) | Returns array of lead objects |
| `PATCH /api/leads/:id` | Update lead fields | Admin, Manager, Sales Agent (own only) | Body may contain any updatable column |
| `GET /health` | Health check | Public | Returns `{status:"ok"}` |

All protected routes require an `Authorization: Bearer <jwt>` header. The JWT must be the token issued by Supabase Auth after a user signs in.

## WhatsApp Integration
The backend does **not** send messages automatically. Use the configured `WHATSAPP_BUSINESS_NUMBER` to build a click‑to‑chat link on the frontend:
```
https://wa.me/<number>?text=Hello%20I%27m%20interested%20in%20the%20property%20ID%20{{leadId}}
```
Replace `<number>` with the value from `.env` (without `+`).

## Testing Checklist
- [ ] Verify `.env` contains valid Supabase URLs and keys.
- [ ] Run `npm run dev` and hit `GET /health` – expect `{status:"ok"}`.
- [ ] Create a test user in Supabase Auth with role `admin` (insert into `profiles`).
- [ ] Obtain a JWT for that user (via Supabase client) and call `POST /api/leads` – should succeed.
- [ ] Repeat with a `sales_agent` user; ensure they can only `GET` leads where `assigned_agent` matches their UID and cannot create leads.
- [ ] Attempt to call any protected endpoint without `Authorization` header – expect 401.
- [ ] Check that RLS policies in Supabase reject unauthorized DB operations (e.g., try inserting a lead directly via Supabase dashboard with a non‑admin role).
- [ ] Validate input sanitisation by sending malformed payloads – expect 400 with validation errors.

## Pending Decisions
- Choose the front‑end framework (React, Vue, etc.) for the chatbot UI – not required for the backend deliverable.
- Define the exact set of lead statuses (e.g., `new`, `contacted`, `qualified`, `lost`).

---
*All secret credentials must remain server‑side. Do not expose the service‑role key to the browser.*