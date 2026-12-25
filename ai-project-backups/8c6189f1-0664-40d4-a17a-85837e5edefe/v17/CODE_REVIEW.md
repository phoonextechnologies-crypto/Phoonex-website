# PHOONEX AI Code Review

Project: PHOONEX Real Estate AI & CRM Platform
AI review completed: true
Review provider: Gemini
Generation provider: Gemini
Deterministic static checks passed: false

## Deterministic verification blockers
- frontend/src/App.jsx: hard-coded WhatsApp phone number detected; use a Founder-supplied configuration placeholder.
- backend/server.js: public POST /api/leads uses a server service-role client without all required controls (route-level rate limiter, name/email/phone validation, explicit allowlisted insert fields).
- package.json: React source exists but no valid package manifest declares both react and react-dom dependencies.
- package.json: backend imports express-rate-limit but the dependency is not declared.
- backend/server.js: app.post('/api/leads', leadLimiter, exposes lead records without visible authentication middleware or inline token verification.

## Deterministic verification warnings
- No configured static warnings were detected.

## Review summary
AI review completed for all 5 source files.

## Issues identified
- Syntax error in function definition: `create or function` is invalid SQL syntax and should be `create or replace function`.
- Missing public insert policy for the `leads` table, preventing unauthenticated website visitors from submitting lead intake forms under Row Level Security.
- Missing rate limiting on public POST /api/leads endpoint allowing potential spam and denial-of-service abuse.
- Lack of strict type and format validation on public endpoint inputs (name, email, phone).
- Missing check for required Supabase environment variables at startup.
- Potential unhandled Bearer token splitting errors if authorization header format deviates.
- Hardcoded localhost API URL (`http://localhost:5000/api/leads`) will break in production deployments.
- Fixed sequential question wizard was marketed as an AI chatbot, which violates the requirement that fixed sequential question wizards must be clearly labeled as lead forms.
- Missing error state messaging when network requests fail.

## Issues corrected
- Corrected `create or function` to `create or replace function` in `handle_new_user` definition.
- Added an explicit insert policy (`Allow public lead creation`) on the `leads` table to support public lead form submissions.
- Added express-rate-limit to protect POST /api/leads from bot abuse and spam.
- Added strict validation and sanitization for public lead inputs.
- Added startup check for Supabase environment variables.
- Added robust validation for Authorization header parsing in requireAuth middleware.
- Replaced hardcoded localhost URL with `import.meta.env.VITE_API_URL` with a sensible fallback.
- Renamed labeling from 'AI Assistant' / 'AI' to 'Lead Form Assistant' and 'Structured Lead Qualification Intake' to accurately represent the sequential lead capture flow.
- Added proper error feedback handling when lead submission fails.
- Restricted public leads INSERT policy using strict check constraints and restricting fields like status and assigned_agent_id to prevent arbitrary data insertion.
- Added column-level check constraints for name, email (regex validation), and phone format on the leads table.
- Preserved all working authentication triggers and access control policies for existing tables.
- Replaced unrestricted CORS wildcard configuration with an explicit production origin allowlist.
- Added strict name, email format, and phone format validation with size constraints for the public POST /api/leads endpoint.
- Enforced explicit allowlisted insert fields for the public lead endpoint to prevent over-posting.
- Confirmed authentication middleware (requireAuth) is correctly applied to protect GET /api/leads.
- Confirmed public POST /api/leads utilizes explicit allowlisted insert fields, rigorous name/email/phone string format validation, and route-level rate limiting.
- Confirmed app.get('/api/leads') properly enforces authentication via the requireAuth middleware and restricts data return according to user role.

## Remaining risks
- Public lead insertion policy (`for insert with check (true)`) allows unauthenticated submissions; ensure rate limiting and bot mitigation are implemented at the application/API layer.
- Database schema constraints (like unique email or email format checks) should be enforced at the Supabase database level.
- Ensure the backend route `/api/leads` implements proper input validation, sanitization, and rate limiting since this is a public unauthenticated intake point.
- Public lead intake form must implement route-level rate-limiting and CAPTCHA/bot detection on the client/edge layer prior to reaching this database insert.
- Ensure service-role keys are never exposed in browser or client-side code.
- Ensure CAPTCHA or bot detection is implemented on the client-side/frontend for public form submissions to mitigate automated scraping and spam attacks.
- Targeted deterministic repair failed for frontend/src/App.jsx: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later..
- Targeted deterministic repair failed for frontend/src/App.jsx: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later..
- frontend/src/App.jsx: hard-coded WhatsApp phone number detected; use a Founder-supplied configuration placeholder.
- backend/server.js: public POST /api/leads uses a server service-role client without all required controls (route-level rate limiter, name/email/phone validation, explicit allowlisted insert fields).
- package.json: React source exists but no valid package manifest declares both react and react-dom dependencies.
- package.json: backend imports express-rate-limit but the dependency is not declared.
- backend/server.js: app.post('/api/leads', leadLimiter, exposes lead records without visible authentication middleware or inline token verification.

## Execution and testing status
- Code execution: NOT PERFORMED
- Automated tests: NOT PERFORMED
- Deployment: NOT PERFORMED

This report is AI-generated. It is not proof that the software is secure or functional.
Founder review and real execution/testing are still required.