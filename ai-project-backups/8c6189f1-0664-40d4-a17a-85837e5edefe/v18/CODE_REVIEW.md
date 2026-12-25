# PHOONEX AI Code Review

Project: PHOONEX Real Estate AI & CRM Platform
AI review completed: true
Review provider: Gemini
Generation provider: Gemini
Deterministic static checks passed: false

## Deterministic verification blockers
- supabase/migrations/20261220000000_init_schema.sql: profiles table has an unrestricted SELECT policy.

## Deterministic verification warnings
- server.js: public lead intake is rate-limited and validated, but add CAPTCHA/bot detection and monitor abuse before production.

## Review summary
AI review completed for all 6 source files.

## Issues identified
- Syntax error in function creation: `create or function` is invalid SQL; it should be `create or replace function`.
- Missing semicolon and `AS $$` block termination terminator for the PL/pgSQL function.
- Trigger creation did not handle idempotency or clean drop if re-running migration.
- Hardcoded real phone number / business detail in example environment file.
- Unauthenticated public lead intake route lacks route-level rate limiting, making it vulnerable to spam and DoS.
- No bot-abuse mitigation or honeypot fields on public lead creation endpoint.
- Input validation for lead payload fields was minimal and didn't check types or sanitize inputs adequately.
- Fixed sequential question widget was labeled as an AI chatbot.
- Potential XSS vulnerability when rendering property attributes directly using innerHTML.
- Incomplete placeholder Supabase client login implementation.

## Issues corrected
- Corrected `create or function` to `create or replace function`.
- Added proper function termination with `$$;`.
- Added `drop trigger if exists` to ensure idempotent migrations.
- Replaced hardcoded WhatsApp number with a generic placeholder to prevent leaking real contact details.
- Added express-rate-limit to the public lead intake route.
- Implemented honeypot check and strict input validation/type checking on the lead intake route.
- Ensured safe scalar conversions and trimming for all lead database insert fields.
- Replaced misleading AI chatbot references with a proper Lead Intake Form nomenclature.
- Added an escapeHtml helper function to protect against XSS when rendering dynamic property content.
- Implemented actual Supabase client authentication call in loginStaff.
- Restricted profiles table SELECT policy so users can only view their own profile or require admin/manager privileges instead of exposing all profiles to every authenticated user.
- Restricted leads INSERT policy to validate required fields, enforce 'new' status, and prevent arbitrary agent assignment rather than allowing unrestricted inserts.
- Replaced unrestricted CORS configuration with an explicit production origin allowlist using environment variables.
- Replaced hardcoded fallback phone number with a safe placeholder.
- Replaced Markdown-wrapped URL with a plain URL in README.md
- Replaced fixed scripted questionnaire with an AI-backed conversation endpoint (/api/chat) supporting dynamic LLM interaction.
- Added missing express-rate-limit dependency to package.json
- Fixed profiles table unrestricted SELECT policy by restricting it to self and admin/manager roles.
- Fixed infinite recursion in profiles RLS policy by introducing a security definer helper function (is_admin_or_manager) to query user roles safely without self-referential policy evaluation overhead.

## Remaining risks
- Public insert policy on `leads` allows unauthenticated lead creation. Ensure rate limiting or bot protection (e.g., CAPTCHA or server-side validation/throttling) is implemented at the API layer.
- Ensure express-rate-limit behaves correctly if behind a reverse proxy (app.set('trust proxy', 1) may be needed depending on deployment).
- Ensure environment variables are correctly injected or provided at build/runtime for Supabase credentials.
- Public lead intake endpoint requires route-level rate limiting and CAPTCHA/bot detection enforcement at the application/API layer to prevent spam and abuse.
- supabase/migrations/20261220000000_init_schema.sql: profiles table has an unrestricted SELECT policy.
- server.js: public lead intake is rate-limited and validated, but add CAPTCHA/bot detection and monitor abuse before production.

## Execution and testing status
- Code execution: NOT PERFORMED
- Automated tests: NOT PERFORMED
- Deployment: NOT PERFORMED

This report is AI-generated. It is not proof that the software is secure or functional.
Founder review and real execution/testing are still required.