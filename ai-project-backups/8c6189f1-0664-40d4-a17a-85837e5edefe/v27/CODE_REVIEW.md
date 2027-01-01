# V27 Code Review

- Adds a responsive browser dashboard for staff sign-in, lead listing, lead creation, status updates and role-limited assignment.
- Supabase Auth sign-in uses the browser publishable/anon key only.
- The browser sends the current Supabase access token to the Express API; the API validates it and uses a user-scoped Supabase client so database RLS remains active.
- Admin and manager can load sales-agent choices; sales agents cannot access the assignment endpoint or change ownership.
- The browser escapes untrusted lead/profile text before rendering.
- This is a static frontend plus API integration draft. It has not been browser-tested against a real customer Supabase project.
- Chatbot AI, WhatsApp messaging, production hosting, rate limiting and live customer data integration remain separate gates.
