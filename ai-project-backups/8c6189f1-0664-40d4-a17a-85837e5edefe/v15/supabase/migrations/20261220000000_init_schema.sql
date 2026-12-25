-- PHOONEX Real Estate Platform Database Schema

CREATE TYPE user_role AS ENUM ('Admin', 'Manager', 'Sales Agent');

-- Profiles table linked to Supabase Auth
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role user_role NOT NULL DEFAULT 'Sales Agent',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Properties table
CREATE TABLE properties (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  budget NUMERIC NOT NULL,
  bedrooms INT NOT NULL,
  status TEXT DEFAULT 'Available',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Leads table
CREATE TABLE leads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT NOT NULL,
  budget NUMERIC,
  location TEXT,
  status TEXT DEFAULT 'New',
  assigned_agent_id UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view own profile or admins/managers can view all" ON profiles
  FOR SELECT USING (
    auth.uid() = id
    OR EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() AND profiles.role IN ('Admin', 'Manager')
    )
  );

CREATE POLICY "Properties viewable by all authenticated users" ON properties
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins and Managers manage properties" ON properties
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('Admin', 'Manager'))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('Admin', 'Manager'))
  );

CREATE POLICY "Leads access based on role" ON leads
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('Admin', 'Manager'))
    OR assigned_agent_id = auth.uid()
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('Admin', 'Manager'))
    OR assigned_agent_id = auth.uid()
  );

-- Secure public lead creation with strict validation requirements
-- Note: Public lead submission should be handled via a secure Edge Function with CAPTCHA/bot detection and rate limiting.
CREATE POLICY "Public can insert validated leads" ON leads
  FOR INSERT WITH CHECK (
    length(trim(name)) > 0 
    AND length(trim(phone)) > 0 
    AND (email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
    AND (budget IS NULL OR budget >= 0)
    AND assigned_agent_id IS NULL
    AND (status IS NULL OR status = 'New')
  );
