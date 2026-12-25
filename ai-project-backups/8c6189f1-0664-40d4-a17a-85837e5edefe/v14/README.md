# PHOONEX Real Estate AI & CRM

## Overview
PHOONEX Real Estate platform featuring an AI Chatbot lead qualification system and role-based CRM (Admin, Manager, Sales Agent).

## Setup Instructions
1. Run `npm install` in the root directory.
2. Run `cd client && npm install` to install frontend dependencies.
3. Configure `.env` with your Supabase credentials and WhatsApp number.
4. Execute SQL migration `supabase/migrations/001_initial_schema.sql` in your Supabase SQL editor.
5. Run `npm run dev` to start both backend and frontend servers.