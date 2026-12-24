-- PHOONEX Real Estate Database Schema

create extension if not exists "uuid-ossp";

-- Profiles table linked to Supabase Auth
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text,
  role text check (role in ('admin', 'manager', 'sales_agent')) default 'sales_agent',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

create policy "Allow public read profiles" on public.profiles for select using (true);
create policy "Allow users to update own profile" on public.profiles for update using (auth.uid() = id);

-- Properties table
create table public.properties (
  id uuid default uuid_generate_v4() primary key,
  title text not null,
  location text not null,
  price numeric not null,
  bedrooms int,
  size_sqft int,
  status text check (status in ('available', 'sold', 'pending')) default 'available',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.properties enable row level security;

create policy "Allow public read properties" on public.properties for select using (true);
create policy "Allow admin/manager modify properties" on public.properties for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
);

-- Leads table
create table public.leads (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  email text not null,
  phone text not null,
  budget numeric,
  location text,
  status text default 'new',
  assigned_agent_id uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.leads enable row level security;

create policy "Admins and managers view all leads" on public.leads for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
);

create policy "Sales agents view assigned leads" on public.leads for select using (
  assigned_agent_id = auth.uid()
);

create policy "Allow lead creation from chatbot" on public.leads for insert with check (true);
