# PHOONEX V25 Code Review

Project: PHOONEX Real Estate Lead Management & Chatbot
Scope: targeted backend authentication, lead validation and ownership repair.

## Changes
- Replaced locally configured JWT_SECRET verification with Supabase Auth getUser(access_token).
- Kept the service-role client server-side and separated it from the Auth validation client.
- Extracted the actual Joi lead schemas into backend/src/leadSchema.js; tests import that exact module.
- Prevented sales agents from assigning or transferring lead ownership.
- Validated manager/admin assignee targets against an existing sales-agent profile.
- Added explicit request-body allowlisting through Joi unknown(false).
- Refactored server startup so the app can be imported for isolated HTTP tests.

## Verification status
- Automated tests are authored but have NOT yet been executed in E2B.
- Supabase integration, live database RLS, frontend login/session flow, CORS production origin, and end-to-end browser behavior remain unverified.
- No deployment or customer delivery has been performed.
