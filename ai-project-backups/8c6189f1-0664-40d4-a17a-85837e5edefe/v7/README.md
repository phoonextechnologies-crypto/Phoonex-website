# PHOONEX Real Estate AI & CRM Platform

## Setup Instructions

1. **Clone and Install Dependencies:**
   ```bash
   npm install
   ```

2. **Configure Environment Variables:**
   Copy `.env.example` to `.env` and fill in your Supabase credentials and WhatsApp business number (`919736258427`).

3. **Database Migration:**
   Run the SQL statements in `supabase_migration.sql` in your Supabase SQL Editor to set up tables and RLS policies.

4. **Run the Server:**
   ```bash
   npm start
   ```
