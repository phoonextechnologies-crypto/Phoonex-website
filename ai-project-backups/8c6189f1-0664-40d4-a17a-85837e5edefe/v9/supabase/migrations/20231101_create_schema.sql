-- 1. Profiles table (stores role per user)
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL DEFAULT 'sales_agent',
    created_at timestamp with time zone DEFAULT now()
);

-- 2. Leads table
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE TABLE IF NOT EXISTS public.leads (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name text NOT NULL,
    email text NOT NULL,
    phone text NOT NULL,
    budget numeric,
    location text,
    status text NOT NULL DEFAULT 'new',
    assigned_agent uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- 3. Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for profiles (only admin can modify roles)
CREATE POLICY "admin can select profiles" ON public.profiles
    FOR SELECT USING (auth.role() = 'admin');
CREATE POLICY "admin can update role" ON public.profiles
    FOR UPDATE USING (auth.role() = 'admin');

-- 5. RLS Policies for leads
-- Admin: full access
CREATE POLICY "admin full access" ON public.leads
    FOR ALL USING (auth.role() = 'admin');
-- Manager: can read all, insert, update status and assign agents (cannot modify other fields)
CREATE POLICY "manager read" ON public.leads
    FOR SELECT USING (auth.role() = 'manager');
CREATE POLICY "manager insert" ON public.leads
    FOR INSERT WITH CHECK (auth.role() = 'manager');
CREATE POLICY "manager update" ON public.leads
    FOR UPDATE USING (auth.role() = 'manager')
    WITH CHECK (
        NEW.name = OLD.name AND
        NEW.email = OLD.email AND
        NEW.phone = OLD.phone AND
        NEW.budget = OLD.budget AND
        NEW.location = OLD.location
    );
-- Sales Agent: can read & update only their assigned leads
CREATE POLICY "agent read own" ON public.leads
    FOR SELECT USING (auth.role() = 'sales_agent' AND assigned_agent = auth.uid());
CREATE POLICY "agent update own" ON public.leads
    FOR UPDATE USING (auth.role() = 'sales_agent' AND assigned_agent = auth.uid());

-- 6. Trigger to keep updated_at fresh
CREATE OR REPLACE FUNCTION public.update_timestamp()
RETURNS trigger AS $$
BEGIN
   NEW.updated_at = now();
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_timestamp
BEFORE UPDATE ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();