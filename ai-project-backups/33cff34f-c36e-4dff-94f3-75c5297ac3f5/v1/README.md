# Clothing Brand Website (Aura & Thread)

Professional e-commerce showcase for men and women (Target age: 18–35) featuring direct WhatsApp ordering.

## Project Structure
- `index.html`: Main storefront layout.
- `style.css`: Modern minimal styling.
- `script.js`: Interactive product grid, details modal, and WhatsApp order generator.
- `supabase/migrations/`: Database schema for categories and products.
- `supabase/functions/`: Deno Edge Function for server-side WhatsApp URL generation.

## Setup Instructions
1. **Supabase Setup**: 
   - Create a new project on Supabase (https://supabase.com).
   - Run the SQL migration script located in `supabase/migrations/20261216000000_clothing_schema.sql` in your Supabase SQL Editor.
2. **Environment Configuration**: 
   - Copy `.env.example` to `.env` and fill in your Supabase URL, Anon Key, and WhatsApp Business Phone Number.
3. **Running Automated Tests**:
   ```bash
   npm test
   ```
4. **Local Development**: 
   - Serve the root directory using any static web server (e.g., `npx serve .`)
