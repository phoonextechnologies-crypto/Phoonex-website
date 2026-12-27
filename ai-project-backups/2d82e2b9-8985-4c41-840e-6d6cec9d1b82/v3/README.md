# PHOONEX Independent Agents Integration Test

Synthetic test environment for autonomous agent communication, secure edge processing, and Supabase RLS verification.

## Setup Instructions

1. **Clone and Configure Environment**
   Copy `.env.example` to `.env` and supply your Supabase project credentials:
   ```bash
   cp .env.example .env
   ```

2. **Database Migration**
   Apply the SQL migration file `supabase/migrations/20260309000000_create_enquiries.sql` in your Supabase SQL editor or via the Supabase CLI.

3. **Deploy Edge Function**
   Deploy the Deno function located at `supabase/functions/enquiries/index.ts` to your Supabase project:
   ```bash
   supabase functions deploy enquiries
   ```

4. **Run Tests**
   Execute the automated test suite non-interactively:
   ```bash
   npm test
   ```
