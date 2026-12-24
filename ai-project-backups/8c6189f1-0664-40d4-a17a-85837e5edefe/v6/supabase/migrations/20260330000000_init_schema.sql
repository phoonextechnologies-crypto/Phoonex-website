-- PHOONEX Real Estate Database Schema

create type user_role as enum ('Admin', 'Manager', 'Sales Agent');
create type lead_status as enum ('New', 'Contacted', 'Qualified', 'Closed');

create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  role user_role not null default 'Sales Agent',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

create table public.properties (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  location text not null,
  price numeric not null,
  bedrooms int not null,
  bathrooms int not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.properties enable row level security;

create table public.leads (
  id uuid default gen_random_uuid() primary key,
  full_name text not null,
  email text not null,
  phone text not null,
  budget numeric,
  location text,
  status lead_status default 'New',
  assigned_agent_id uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.leads enable row level security;

-- RLS Policies
create policy "Allow read access to authenticated users" on public.profiles for select using (auth.role() = 'authenticated');
create policy "Allow read properties for all" on public.properties for select using (true);

create policy "Leads access based on role" on public.leads for all using (
  exists (
    select 1 from public.profiles
    where profiles.id = auth.uid()
    and (profiles.role = 'Admin' or profiles.role = 'Manager' or profiles.assigned_agent_id = auth.uid())
  );
);