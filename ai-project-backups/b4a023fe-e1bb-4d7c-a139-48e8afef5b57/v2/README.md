# BabyBites Organic E-Commerce Platform

Developed under the PHOONEX AI Development Engine for customer Rahul Sharma.

## Project Overview
- **Business Type:** Online baby food business targeting parents
- **Tech Stack:** Node.js, Express, Supabase PostgreSQL, Tailwind CSS
- **Key Features:** Product catalog, order management, WhatsApp integration, strict role-based access control.

## Setup Instructions
1. Copy `.env.example` to `.env` and fill in Supabase credentials and ALLOWED_ORIGINS.
2. Run `npm install` to install dependencies.
3. Apply `supabase/migrations/20260330000000_initial_schema.sql` to your Supabase project.
4. Run `npm start` to launch the server.
5. Run `npm test` to execute the automated test suite.
