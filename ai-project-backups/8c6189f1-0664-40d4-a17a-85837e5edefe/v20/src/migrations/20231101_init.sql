-- Enable uuid-ossp extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table to store user roles (one‑to‑one with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'sales_agent' CHECK (role IN ('admin','manager','sales_agent'))
);

-- Leads table
CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  budget numeric,
  location text,
  status text NOT NULL DEFAULT 'new',
  assigned_agent uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Row Level Security
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- Helper function to fetch a user's role securely
CREATE OR REPLACE FUNCTION public.get_user_role(uid uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT role FROM public.profiles WHERE id = uid;
$$;

-- SELECT policy
CREATE POLICY select_leads ON public.leads FOR SELECT USING (
  (public.get_user_role(auth.uid())) IN ('admin','manager')
  OR (assigned_agent = auth.uid() AND public.get_user_role(auth.uid()) = 'sales_agent')
);

-- INSERT policy
CREATE POLICY insert_leads ON public.leads FOR INSERT WITH CHECK (
  (public.get_user_role(auth.uid())) = 'admin'
  OR (public.get_user_role(auth.uid())) = 'manager'
  OR (public.get_user_role(auth.uid())) = 'sales_agent' AND assigned_agent = auth.uid()
);

-- UPDATE policy
CREATE POLICY update_leads ON public.leads FOR UPDATE USING (
  (public.get_user_role(auth.uid())) IN ('admin','manager')
  OR (assigned_agent = auth.uid() AND public.get_user_role(auth.uid()) = 'sales_agent')
) WITH CHECK (
  (public.get_user_role(auth.uid())) IN ('admin','manager')
  OR (assigned_agent = auth.uid() AND public.get_user_role(auth.uid()) = 'sales_agent')
);

-- Ensure timestamps are updated automatically
CREATE OR REPLACE FUNCTION public.update_timestamp()
RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_timestamp BEFORE UPDATE ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();