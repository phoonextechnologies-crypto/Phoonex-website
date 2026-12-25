# PHOONEX Real Estate AI & CRM Platform

## Overview
Standalone AI-powered Real Estate platform featuring an intelligent conversational lead qualification chatbot, role-based CRM (Admin, Manager, Sales Agent), Supabase backend database, and WhatsApp integration.

## Setup Instructions
1. **Supabase Database Setup**:
   - Create a new Supabase project.
   - Run the SQL script from `supabase_migration.sql` in the Supabase SQL Editor.
2. **Backend Configuration**:
   - Navigate to root directory and create `.env` based on `.env.example`.
   - Install dependencies: `npm install`
   - Start server: `node backend/server.js`
3. **Frontend Configuration**:
   - Navigate to `frontend/` directory.
   - Install dependencies: `npm install`
   - Start frontend: `npm run dev`