# PHOONEX Real Estate AI & CRM Platform

Standalone AI-powered real estate solution built for Komal Verma.

## Setup Instructions

1. **Supabase Setup**:
   - Create a new project on https://supabase.com.
   - Run the SQL script located in `supabase/migrations/20261220000000_init_schema.sql` inside the Supabase SQL Editor.
   - Obtain your Database connection string and Service Role Key.

2. **Environment Configuration**:
   - Copy `.env.example` to `.env` and fill in your Supabase credentials and WhatsApp business number.

3. **Install Dependencies**:
   ```bash
   npm install
   ```

4. **Run the Application**:
   ```bash
   npm start
   ```

5. **Access the Frontend**:
   - Open `public/index.html` in your browser or serve via Express static middleware.
