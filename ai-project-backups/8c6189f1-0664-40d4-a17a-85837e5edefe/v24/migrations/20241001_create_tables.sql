-- Enable uuid-ossp extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table (Supabase Auth will populate "auth.users"; we keep a lightweight profile view)
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email text NOT NULL UNIQUE,
    role text NOT NULL DEFAULT 'sales_agent' CHECK (role IN ('admin','manager','sales_agent')),
    created_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Helper function to fetch current user's role securely via profiles table
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS text
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    user_role text;
BEGIN
    SELECT role INTO user_role FROM public.profiles WHERE id = auth.uid();
    RETURN user_role;
END;
$$ LANGUAGE plpgsql;

-- Leads table
CREATE TABLE IF NOT EXISTS public.leads (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name text NOT NULL CHECK (length(trim(name)) > 0 AND length(name) <= 100),
    email text NOT NULL CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    phone text NOT NULL CHECK (phone ~* '^[+]?[0-9 \-\(\)]{7,20}$'),
    budget numeric NOT NULL CHECK (budget >= 0),
    location text NOT NULL CHECK (length(trim(location)) > 0),
    status text NOT NULL DEFAULT 'new',
    assigned_agent uuid REFERENCES public.profiles(id),
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Row Level Security
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY profiles_self_read ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL TO authenticated USING (public.get_user_role() = 'admin');

-- Policies
-- Admin: full access
CREATE POLICY admin_full_access ON public.leads FOR ALL TO authenticated USING (public.get_user_role() = 'admin');

-- Manager: can read all, update status, assign agents
CREATE POLICY manager_read ON public.leads FOR SELECT TO authenticated USING (public.get_user_role() = 'manager');
CREATE POLICY manager_update ON public.leads FOR UPDATE TO authenticated USING (public.get_user_role() = 'manager');

-- Sales Agent: can read/write only leads assigned to them
CREATE POLICY sales_read ON public.leads FOR SELECT TO authenticated USING (
    public.get_user_role() = 'sales_agent' AND assigned_agent = auth.uid()
);
CREATE POLICY sales_insert ON public.leads FOR INSERT TO authenticated WITH CHECK (
    public.get_user_role() = 'sales_agent'
);
CREATE POLICY sales_update ON public.leads FOR UPDATE TO authenticated USING (
    public.get_user_role() = 'sales_agent' AND assigned_agent = auth.uid()
) WITH CHECK (
    public.get_user_role() = 'sales_agent' AND assigned_agent = auth.uid()
);

-- Public lead intake (anon/unauthenticated users can insert leads safely with strict check constraints and rate limiting at application level)
CREATE POLICY public_lead_insert ON public.leads FOR INSERT TO anon WITH CHECK (
    status = 'new' AND assigned_agent IS NULL
);

-- Ensure timestamps are updated automatically with SECURITY DEFINER and explicit search_path
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger 
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
   NEW.updated_at = now();
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_timestamp BEFORE UPDATE ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
