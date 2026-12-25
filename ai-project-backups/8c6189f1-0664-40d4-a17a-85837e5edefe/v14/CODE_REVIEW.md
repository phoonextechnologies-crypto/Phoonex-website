# PHOONEX AI Code Review

Project: PHOONEX Real Estate AI & CRM
AI review completed: false
Review provider: Gemini
Generation provider: Gemini
Deterministic static checks passed: false

## Deterministic verification blockers
- server.js: POST /api/leads appears public while the server uses a service-role Supabase client; add a constrained server-side intake design, validation and rate limiting.

## Deterministic verification warnings
- No configured static warnings were detected.

## Review summary
AI review completed for 6 of 7 source files. Some files still require review.

## Issues identified
- Hardcoded real phone number '919736258427' present in the example environment file.
- Missing `with check` clause on policies that use `for all` (which covers INSERT, UPDATE, DELETE). Without a `with check` expression, write operations might be incorrectly permitted or fail validation unexpectedly depending on Postgres/Supabase version evaluation context.
- Missing validation for required environment variables SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY at startup.
- Fragile bearer token parsing (`authHeader.split(' ')[1]`) could throw an exception or return undefined if the header format is unexpected.
- Unchecked error when querying user profiles in `requireAuth` middleware.
- Potential TypeError if `data` is empty/null when returning the newly inserted lead in `POST /api/leads`.
- State closure bug: Using asynchronous state updates with sequential steps referencing `formData` directly causes race conditions where stale or missing state values are sent to the backend during the chat flow.
- Potential XSS or unescaped data rendering risks if user input or server payloads contain unsanitized markup (though React escapes text by default, proper sanitization or error checking on payloads is advised).

## Issues corrected
- Replaced the hardcoded phone number with a placeholder 'your-whatsapp-business-number' to prevent leaking sensitive or personal contact information.
- Added explicit `with check` clauses matching the `using` conditions for the `properties` and `leads` `for all` policies to ensure row-level security is correctly enforced on inserts and updates.
- Added startup checks for missing Supabase environment variables.
- Improved `requireAuth` token extraction robustness by verifying the Bearer schema format.
- Handled potential errors during profile lookup in `requireAuth`.
- Added safety check for `data` array length when returning created lead.
- Fixed form state aggregation inside `handleChatSubmit` by extracting the `userInput` value immediately and using functional state updates (`prev => ({ ...prev, ... })`) to ensure predictable accumulation of lead details before submission.
- Restricted profiles SELECT policy so users can only view their own profile or authorized Admin/Manager roles instead of blanket authenticated access.
- Replaced unrestricted public lead insert policy with a validated policy enforcing structural constraints on name, email format, and phone number to prevent spam and abuse.
- Replaced wildcard CORS configuration with an explicit allowed-origin list using the ALLOWED_ORIGINS environment variable.
- Added express-rate-limit to the public POST /api/leads endpoint to prevent spam and abuse.
- Added strict validation and sanitization for name, email, phone, and optional fields on the public lead intake route.
- Replaced hard-coded WhatsApp phone number with REACT_APP_WHATSAPP_NUMBER environment variable configuration placeholder.

## Remaining risks
- Ensure that profile creation upon user signup is handled via a secure database trigger, otherwise users might not be able to query profiles or leads if no row exists in `public.profiles` for their `auth.uid()`.
- Rate limiting is not implemented on public endpoints like `POST /api/leads`, which could leave it vulnerable to spam submissions.
- Input sanitization/validation is minimal for fields like email and phone number.
- Hardcoded API base URL (http://localhost:5000) should ideally be configured via environment variables for production deployments.
- Independent review failed for README.md: Gemini review failed: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.. Original file preserved.
- Database-level RLS policies cannot perform rate limiting natively; high-frequency public lead submissions should be further protected using API-level rate limiting or Edge Functions with CAPTCHA/bot detection.
- server.js: POST /api/leads appears public while the server uses a service-role Supabase client; add a constrained server-side intake design, validation and rate limiting.

## Execution and testing status
- Code execution: NOT PERFORMED
- Automated tests: NOT PERFORMED
- Deployment: NOT PERFORMED

This report is AI-generated. It is not proof that the software is secure or functional.
Founder review and real execution/testing are still required.