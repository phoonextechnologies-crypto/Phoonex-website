-- PHOONEX Real Estate Database Schema

create type user_role as enum ('Admin', 'Manager', 'Sales Agent');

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
  budget numeric not null,
  size_sqft integer not null,
  bedrooms integer not null,
  status text default 'Available',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.properties enable row level security;

create table public.leads (
  id uuid default gen_random_uuid() primary key,
  full_name text not null,
  email text not null,
  phone text not null,
  budget numeric not null,
  location text not null,
  status text default 'New',
  assigned_agent_id uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.leads enable row level security;

-- RLS Policies
create policy "Allow validated public lead creation with constraints" on public.leads for insert with check (
  length(trim(full_name)) > 0
  and length(trim(email)) > 3
  and email like '%@%'
  and length(trim(phone)) >= 7
  and budget >= 0
  and length(trim(location)) > 0
  and (assigned_agent_id is null)
);

create policy "Agents can view assigned leads" on public.leads for select using (
  auth.uid() = assigned_agent_id 
  or exists (select 1 from public.profiles where id = auth.uid() and role in ('Admin', 'Manager'))
);

create policy "Admins and Managers can update leads" on public.leads for update using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('Admin', 'Manager', 'Sales Agent'))
);

create policy "Anyone can view available properties" on public.properties for select using (true);

create policy "Admins and Managers can manage properties" on public.properties for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('Admin', 'Manager'))
);
