# PHOONEX AI Code Review

Project: PHOONEX Real Estate Lead Management & Chatbot
AI review completed: false
Review provider: Gemini
Generation provider: Groq
Deterministic static checks passed: false

## Deterministic verification blockers
- backend/src/index.js: wildcard or unrestricted CORS detected; configure an explicit production origin allowlist.
- backend/src/index.js: public POST /api/leads uses a server service-role client without all required controls (route-level rate limiter, name/email/phone validation, explicit allowlisted insert fields).
- frontend/package.json: React source exists but no applicable package manifest declares both react and react-dom dependencies.

## Deterministic verification warnings
- No configured static warnings were detected.

## Review summary
AI review completed for 7 of 8 source files. Some files still require review.

## Issues identified
- Using bash-style variable interpolation (${SUPABASE_URL}) in .env files is not natively supported by standard dotenv parsers unless explicitly handled, which can lead to undefined environment variables in React builds.
- Altering auth schema tables (`alter table auth.profiles`) is not supported or recommended in Supabase managed environments; profiles should reside in public schema.
- Insert policy for admin uses `using` instead of `with check`, which is incorrect for insert policies in PostgreSQL RLS.
- Trigger function `update_timestamp` lacks `SECURITY DEFINER` and an explicit `search_path`, which is a security best practice for Postgres functions.
- Supabase insert did not call .select(), so data[0] was undefined and caused potential runtime issues or returned undefined response bodies on creation.
- Using .single() on Supabase queries throws an error when 0 rows are returned instead of returning null, resulting in confusing 404 or 400 errors incorrectly handled.
- Possible undefined data or user object if supabase.auth.getUser returns empty data without error.
- Potential unhandled error if profile is missing when using .single() query.
- Assumed token was always present and forced Authorization header even if public lead intake is supported.
- Did not check if onLeadCreated prop was provided before calling it.

## Issues corrected
- Replaced bash-style interpolation with explicit placeholder values for REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY to ensure standard dotenv compatibility.
- Removed the unsafe modification of the `auth` schema table.
- Corrected admin insert policy to use `with check` instead of `using`.
- Updated trigger function with SECURITY DEFINER and an explicit safe search_path.
- Added .select() to the lead insertion query to ensure the newly created record is returned properly.
- Switched from .single() to .maybeSingle() and added proper checks for missing data to gracefully return 404 or handle errors.
- Added explicit check for data and data.user after fetching user from Supabase auth.
- Added fallback handling for profile lookup to ensure robust authorization attachment.
- Made Authorization header optional if token is not supplied.
- Added safety check for onLeadCreated callback.
- Replaced hard-coded WhatsApp phone number with a Founder-supplied configuration placeholder.

## Remaining risks
- Assumes `auth.role()` or custom claims are properly configured on JWT tokens for role checking.
- Ensure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are defined in environment variables.
- Independent review failed for frontend/src/App.jsx: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.. Original file preserved.
- Targeted deterministic repair failed for backend/src/index.js: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later..
- Could not auto-create frontend/package.json: source file limit (8) reached. The blocker remains and Founder review is required.
- Targeted deterministic repair failed for backend/src/index.js: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later..
- Could not auto-create frontend/package.json: source file limit (8) reached. The blocker remains and Founder review is required.
- backend/src/index.js: wildcard or unrestricted CORS detected; configure an explicit production origin allowlist.
- backend/src/index.js: public POST /api/leads uses a server service-role client without all required controls (route-level rate limiter, name/email/phone validation, explicit allowlisted insert fields).
- frontend/package.json: React source exists but no applicable package manifest declares both react and react-dom dependencies.

## Execution and testing status
- Code execution: NOT PERFORMED
- Automated tests: NOT PERFORMED
- Deployment: NOT PERFORMED

This report is AI-generated. It is not proof that the software is secure or functional.
Founder review and real execution/testing are still required.