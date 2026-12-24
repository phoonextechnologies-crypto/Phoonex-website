-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table linked to Supabase Auth
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  role text not null check (role in ('admin', 'manager', 'sales_agent')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Properties table
create table public.properties (
  id uuid default uuid_generate_v4() primary key,
  title text not null,
  location text not null,
  budget numeric not null,
  size text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Leads table
create table public.leads (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  email text not null,
  phone text not null,
  budget numeric,
  location text,
  status text default 'new' check (status in ('new', 'qualified', 'contacted', 'closed')),
  assigned_agent_id uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.leads enable row level security;

-- RLS Policies
create policy "Allow public read on properties" on public.properties for select using (true);

create policy "Allow authenticated users to read profiles" on public.profiles for select using (auth.role() = 'authenticated');

create policy "Users can update their own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "Sales agents view assigned leads" on public.leads for select using (
  auth.uid() = assigned_agent_id or
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
);

create policy "Sales agents update assigned leads" on public.leads for update using (
  auth.uid() = assigned_agent_id
) with check (
  auth.uid() = assigned_agent_id
);

create policy "Admins and managers full lead access" on public.leads for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
) with check (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
);

create policy "Authenticated users can insert leads" on public.leads for insert with check (
  auth.role() = 'authenticated'
);
