# PHOONEX Real Estate AI & CRM Platform

Built for Komal Verma / PHOONEX Technologies.

## Setup Instructions

1. **Supabase Setup**:
   - Create a new project on https://supabase.com.
   - Execute the SQL migration located in `supabase/migrations/20261220000000_init_schema.sql` in your Supabase SQL Editor.
   - Obtain your Supabase URL and Service Role Key.

2. **Configuration**:
   - Copy `.env.example` to `.env` and fill in your Supabase credentials and WhatsApp Business number.

3. **Installation & Running**:
   ```bash
   npm install
   npm start
   ```

4. **Accessing the Application**:
   - Open `http://localhost:3000` in your browser.
