# PHOONEX Independent Agents Integration Test

Internal synthetic testing suite designed for validating Supabase database migrations, RLS policies, Edge Function endpoints, and frontend client contracts.

## Setup Instructions

1. **Database Migration**: Apply `supabase/migrations/20260330000000_create_enquiries.sql` to your Supabase project instance.
2. **Edge Function**: Deploy `supabase/functions/enquiries/index.ts` as a Supabase Edge Function.
3. **Environment Variables**: Configure `SUPABASE_URL` and `SUPABASE_ANON_KEY` securely in your Supabase environment.
4. **Running Automated Tests**: Execute `npm test` from the root directory to run the test suite.

## Constraints
- Internal synthetic test only.
- No customer data or external contact.
