# PHOONEX Real Estate AI & CRM Platform

## Overview
Standalone AI-powered real estate platform featuring intelligent lead qualification chatbot, role-based CRM (Admin, Manager, Sales Agent), and WhatsApp integration.

## Setup Instructions
1. Clone repository and install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env` based on `.env.example` with your Supabase URL and Service Role Key.
3. Run the Supabase SQL migration located in `supabase/migrations/` in your Supabase SQL Editor.
4. Start the backend server:
   ```bash
   npm start
   ```