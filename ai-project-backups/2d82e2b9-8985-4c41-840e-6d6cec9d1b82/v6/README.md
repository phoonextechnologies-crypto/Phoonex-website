# PHOONEX Independent Agents Integration Test

Internal synthetic test environment for PHOONEX AI Workforce.

## Setup Instructions

1. Copy `.env.example` to `.env` and supply your Supabase credentials.
2. Apply the database migration:
   ```bash
   supabase db reset
   ```
3. Serve the local edge function:
   ```bash
   supabase functions serve demo-enquiry --no-verify-jwt
   ```
4. Run automated tests:
   ```bash
   npm test
   ```

## Constraints
- No customer data
- No external contact
- No payments
- No production deployment
