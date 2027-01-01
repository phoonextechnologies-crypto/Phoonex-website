# PHOONEX Real Estate Lead Desk — V27

## Included
- Supabase email/password staff sign-in.
- Role-aware dashboard for admin, manager and sales agent.
- Lead list, search, create, status update and admin/manager assignment.
- Express API validates Supabase sessions and forwards the same access token to the database client, preserving RLS.
- Responsive static frontend in `public/`.

## Configure locally
1. Copy `.env.example` to `.env` and set the standalone customer's Supabase URL and publishable/anon key.
2. Set `ALLOWED_ORIGINS` to the exact frontend origin.
3. Edit `public/config.js` with the same Supabase URL, publishable/anon key and backend API URL.
4. Install dependencies with `npm install`.
5. Run `npm test`, then `npm start`.
6. Serve the `public/` directory from a static host. Host the Express API separately and set CORS to the static frontend origin.

## Important
- Never place a service-role/secret key in `public/config.js`.
- Apply the included migrations only to the standalone customer Supabase project after reviewing its existing schema and policies. Never apply them to PHOONEX's own production project.
- Tests use mocked Auth/DB services and static checks; real customer Auth/RLS/browser integration remains to be done.
- AI chatbot, WhatsApp automation, rate limiting, monitoring and production deployment are not included in this V27 milestone.
