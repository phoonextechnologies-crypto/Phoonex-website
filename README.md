# PHOONEX Technologies — Version 2 starter

Mobile-friendly static website based on the supplied V1 design, with a Supabase-backed enquiry form and a protected admin area.

## Files
- `index.html`, `style.css`, `favicon.svg` — public website and original brand styling
- `script.js` — mobile navigation, footer year, Supabase contact form
- `config.js` — project URL and public publishable key
- `admin/login.html` — admin sign-in (loads the shared `config.js`)
- `admin/dashboard.html` — enquiry, services and projects management

## Supabase requirements
1. The `profiles`, `enquiries`, `services`, and `projects` tables must exist.
2. Row Level Security must be enabled and policies must match the setup SQL supplied during development.
3. The admin user's `profiles.role` must be `admin`.
4. In Authentication settings, configure the site's deployed URL under the allowed redirect/site URL settings if needed.
5. Publishable key is intended for browser use. Never put a secret/service_role key in frontend files.

## Run locally on Android
Keep all files/folders together. Open `index.html` in Acode preview or a browser. For authentication and Supabase requests, use a hosted HTTPS origin when possible; local `file://` behavior can vary.

## Admin
Open `/admin/login.html`, sign in with the Supabase admin user's email and password. The dashboard checks the signed-in user's `profiles.role` before showing data.

## Current scope / not yet included
- AI chatbot is not connected to an AI model yet. Do not put an AI provider secret in browser code; add a server-side/Edge Function endpoint first.
- Project image uploads require creating a Supabase Storage bucket and Storage policies; current project manager supports title, description and project URL.
- This is a static frontend using Supabase services, not a private server.
