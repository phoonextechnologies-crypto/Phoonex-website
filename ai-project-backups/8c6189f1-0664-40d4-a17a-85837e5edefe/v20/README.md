# PHOONEX Real Estate Chatbot & Lead Management

## Overview
This repository contains a minimal but **secure** full‑stack application built on Supabase. It provides:
- Supabase Auth (email/password) with role‑based access control (Admin, Manager, Sales Agent).
- A PostgreSQL `leads` table protected by Row Level Security (RLS).
- An Express backend that validates JWTs, enforces server‑side permissions, and exposes CRUD endpoints.
- A lightweight React frontend (served as static files) that logs in, lists leads, creates new leads, and generates a WhatsApp click‑to‑chat link.

## Prerequisites
- Node.js (v18 or later)
- A Supabase project (free tier is sufficient)
- `psql` client for applying the migration (optional – Supabase UI can run the SQL).

## Setup Steps
1. **Clone the repo**
   ```bash
   git clone <repo‑url>
   cd phoonex-realestate-chatbot
   ```

2. **Create a `.env` file** from the example and fill in your Supabase credentials and WhatsApp number.
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and replace the placeholder values with your real ones.

3. **Install backend dependencies**
   ```bash
   npm install
   ```

4. **Run the SQL migration** (you can paste the content of `src/migrations/20231101_init.sql` into Supabase's SQL editor or use `psql`). This will create the `profiles` and `leads` tables and the necessary RLS policies.

5. **Start the server**
   ```bash
   npm run dev
   ```
   The API will be available at `http://localhost:3000/api/...`.

6. **Serve the static frontend** (for development you can use any static server, e.g., `npx serve public`). Ensure the frontend is reachable at the same origin or configure CORS accordingly.

7. **Create initial users** via Supabase Auth UI.
   - The signup trigger (set up in Supabase) will automatically create a `profiles` row with role `sales_agent`.
   - To assign `admin` or `manager` roles, run the following SQL as a trusted admin:
   ```sql
   INSERT INTO public.profiles (id, role) VALUES ('<user‑uuid>', 'admin');
   ```
   Replace `<user‑uuid>` with the `auth.users.id` of the account.

## Security Highlights
- **Never expose** the `SUPABASE_SERVICE_ROLE_KEY` to the browser – it lives only in `.env` and is used server‑side.
- JWTs are verified on every protected endpoint using Supabase's `auth.getUser`.
- Roles are read from the trusted `profiles` table on the server; no client‑side role spoofing is accepted.
- All database access is guarded by Row Level Security policies that reference a SECURITY DEFINER helper (`get_user_role`).
- Input validation is performed both in the backend (required fields) and in the frontend (HTML5 required attributes).

## Testing Checklist
- [ ] Verify that a newly signed‑up user receives the default `sales_agent` role.
- [ ] Attempt to call `/api/leads` without a token – expect 401.
- [ ] Log in as a sales agent and confirm you only see leads where `assigned_agent` matches your user ID.
- [ ] Log in as an admin and confirm you can see, create, and update any lead.
- [ ] Try to create a lead with `assigned_agent` set to another user while logged in as a sales agent – expect 400/403.
- [ ] Check that the WhatsApp link opens the correct chat window with a pre‑filled message.
- [ ] Ensure RLS policies reject direct Supabase client queries that bypass the backend (e.g., using the anon key).
- [ ] Confirm that the service‑role key is **not** present in any client‑side bundle or `index.html`.

## Pending Decisions
- Property catalogue source: the current scope only handles lead qualification; actual property matching will require a separate data source or table, which is not defined yet.

---

*This project follows PHOONEX’s hardened development guidelines and uses real Supabase services for persistence and authentication.*
