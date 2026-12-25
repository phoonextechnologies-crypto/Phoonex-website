# PHOONEX AI Code Review

Project: PHOONEX Real Estate AI & CRM Platform
AI review completed: false
Review provider: Gemini
Generation provider: Gemini
Deterministic static checks passed: true

## Deterministic verification blockers
- No configured deterministic blockers were detected.

## Deterministic verification warnings
- No configured static warnings were detected.

## Review summary
AI review completed for 6 of 7 source files. Some files still require review.

## Issues identified
- Hardcoded real phone number (919736258427) in the example template file, which violates guidelines against exposing actual business details/phone numbers.
- Missing WITH CHECK clauses on ALL policies, which can bypass security restrictions during INSERT operations.
- No public insert policy for leads table, preventing unauthenticated website visitors from submitting lead intake forms.
- Unauthenticated public lead intake endpoint (/api/chatbot) lacks rate limiting, exposing the application to bot spam and database flooding.
- Lack of strict input validation and sanitization on public lead intake fields.
- Potential leakage of raw internal error messages in catch blocks to clients.
- Bearer token extraction does not verify if the split token array actually contains a token element.

## Issues corrected
- Replaced the hardcoded phone number with a generic placeholder string 'your-whatsapp-business-number'.
- Added WITH CHECK clauses to properties and leads policies to ensure write/update operations properly enforce role and assignment checks.
- Added an INSERT policy for the leads table allowing public lead capture while maintaining existing RLS protection for reading, updating, and deleting leads.
- Added express-rate-limit to /api/chatbot to mitigate bot-abuse and limit intake requests per IP.
- Implemented strict validation and sanitization for name, phone, email, location, and budget on the public intake route.
- Standardized error responses to prevent sensitive stack traces or internal database errors from leaking to users.
- Added check for extracted token presence during header parsing.
- Restricted profiles SELECT policy so users can only view their own profile or admins/managers can view all profiles, preventing full exposure of all user profiles to every authenticated user.
- Replaced unrestricted leads INSERT policy with strict validation rules (requiring non-empty name and phone, valid email format if provided, valid budget, and preventing public assignment of agents or arbitrary initial statuses).
- Replaced unrestricted CORS wildcard configuration with an explicit production origin allowlist using environment variables.
- Replaced hard-coded localhost API URL with a configurable production-ready base URL using import.meta.env.VITE_API_BASE_URL.
- Added react and react-dom dependencies to package.json manifest as React source files exist.

## Remaining risks
- Public lead intake allows unauthenticated inserts; ensure application-level rate limiting, bot-abuse mitigation (e.g. CAPTCHA), and input validation are implemented on the server/API layer.
- Ensure 'express-rate-limit' package is installed in package.json dependencies.
- Ensure production deployment correctly handles trust proxy settings if behind a load balancer or reverse proxy.
- Independent review failed for src/App.jsx: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.. Original file preserved.
- Direct public inserts into the leads table still rely on DB-level checks; recommended best practice is routing public lead submissions through a secured Edge Function implementing CAPTCHA and rate-limiting to completely prevent spam and volumetric abuse.
- Ensure CAPTCHA/bot detection token is verified on the public /api/chatbot route if automated bot spam persists.

## Execution and testing status
- Code execution: NOT PERFORMED
- Automated tests: NOT PERFORMED
- Deployment: NOT PERFORMED

This report is AI-generated. It is not proof that the software is secure or functional.
Founder review and real execution/testing are still required.