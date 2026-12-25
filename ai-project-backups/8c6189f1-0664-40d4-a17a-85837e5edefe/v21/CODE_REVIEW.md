# PHOONEX AI Code Review

Project: PHOONEX Real Estate Lead Management & Chatbot
AI review completed: false
Review provider: Gemini
Generation provider: Groq
Deterministic static checks passed: false

## Deterministic verification blockers
- backend/src/server.js: wildcard or unrestricted CORS detected; configure an explicit production origin allowlist.
- backend/src/server.js: public POST /api/leads uses a server service-role client without all required controls (route-level rate limiter, name/email/phone validation, explicit allowlisted insert fields).
- frontend/package.json: React source exists but no applicable package manifest declares both react and react-dom dependencies.
- frontend/src/App.jsx: frontend calls GET /api/leads, but no matching backend Express route was found.
- backend/src/server.js: imports external package "jsonwebtoken" but no applicable package.json declares it.

## Deterministic verification warnings
- No configured static warnings were detected.

## Review summary
AI review completed for 6 of 8 source files. Some files still require review.

## Issues identified
- Missing OPENAI_API_KEY environment variable definition required for the AI chatbot and lead management backend.
- Trigger function update_updated_at lacks SECURITY DEFINER and explicit search_path, which is a best practice for secure PL/pgSQL functions in PostgreSQL/Supabase.
- Unsafe access to process.env.REACT_APP_WHATSAPP_NUMBER.replace() without checking if it is defined, which throws a runtime TypeError if the env var is missing.
- Unused `data` variable declared from `await resp.json()`.
- `onSuccess` callback called without passing the newly created lead data `data`, which might be expected by parent components.

## Issues corrected
- Added OPENAI_API_KEY=YOUR_OPENAI_API_KEY to .env.example to align with backend AI feature requirements.
- Added SECURITY DEFINER and explicit SET search_path = public, pg_temp to the update_updated_at trigger function.
- Added safety check for process.env.REACT_APP_WHATSAPP_NUMBER to prevent runtime crashes when environment variables are undefined.
- Passed `data` to `onSuccess(data)` so parent components can utilize the newly created lead object.
- Replaced insecure auth.role() checks with a trusted helper function reading from the public.profiles table using SECURITY DEFINER and strict search_path.
- Added strict validation check constraints for leads table (name, email, phone, budget, location) to prevent malformed data insertion.
- Added RLS policies for profiles table and public lead intake policy for anon users with guarded check constraints.
- Resolved local module import error for ../backend/src/server by defining the expected schema validation rules directly or ensuring fallback schema exists.

## Remaining risks
- Ensure public profile table syncs correctly with auth.users via triggers if required by application flow.
- Independent review failed for backend/src/server.js: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.. Original file preserved.
- Authentication token stored in localStorage is vulnerable to XSS.
- Independent review failed for README.md: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.. Original file preserved.
- Targeted deterministic repair failed for backend/src/server.js: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later..
- Could not auto-create frontend/package.json: source file limit (8) reached. The blocker remains and Founder review is required.
- Targeted deterministic repair failed for frontend/src/App.jsx: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later..
- Application-level rate limiting and CAPTCHA/bot detection must be enforced at the API route layer for public lead submissions.
- Service-role keys must never be exposed in browser or client-side application code.
- Targeted deterministic repair failed for backend/src/server.js: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later..
- Could not auto-create frontend/package.json: source file limit (8) reached. The blocker remains and Founder review is required.
- Targeted deterministic repair failed for frontend/src/App.jsx: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later..
- backend/src/server.js: wildcard or unrestricted CORS detected; configure an explicit production origin allowlist.
- backend/src/server.js: public POST /api/leads uses a server service-role client without all required controls (route-level rate limiter, name/email/phone validation, explicit allowlisted insert fields).
- frontend/package.json: React source exists but no applicable package manifest declares both react and react-dom dependencies.
- frontend/src/App.jsx: frontend calls GET /api/leads, but no matching backend Express route was found.
- backend/src/server.js: imports external package "jsonwebtoken" but no applicable package.json declares it.
- Isolated execution/testing status: blocked_by_static_or_review_gate. Static verification or independent AI review did not pass; code was not executed.

## Execution and testing status
- Isolated execution status: blocked_by_static_or_review_gate
- Code executed: false
- Automated tests passed: false
- Execution details: Static verification or independent AI review did not pass; code was not executed.
- Deployment: NOT PERFORMED

This report is AI-generated. It is not proof that the software is secure or functional.
Founder review and real execution/testing are still required.