-- PHOONEX Database Schema & RLS Policies

create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  role text not null check (role in ('Admin', 'Manager', 'Sales Agent')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

create table public.properties (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  location text not null,
  price numeric not null,
  bedrooms int not null,
  sqft int not null,
  status text default 'Available',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.properties enable row level security;

create table public.leads (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text not null,
  phone text not null,
  budget numeric,
  location text,
  property_size text,
  status text default 'New',
  assigned_agent_id uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.leads enable row level security;

-- RLS Policies
create policy "Allow public read for properties" on public.properties for select using (true);
create policy "Allow admin/manager write properties" on public.properties for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('Admin', 'Manager'))
) with check (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('Admin', 'Manager'))
);

create policy "Profiles viewable by owner or authorized roles" on public.profiles for select using (
  id = auth.uid() or exists (
    select 1 from public.profiles 
    where id = auth.uid() and role in ('Admin', 'Manager')
  )
);

create policy "Leads access based on role" on public.leads for all using (
  exists (
    select 1 from public.profiles 
    where id = auth.uid() 
    and (role in ('Admin', 'Manager') or (role = 'Sales Agent' and assigned_agent_id = auth.uid()))
  )
) with check (
  exists (
    select 1 from public.profiles 
    where id = auth.uid() 
    and (role in ('Admin', 'Manager') or (role = 'Sales Agent' and assigned_agent_id = auth.uid()))
  )
);

create policy "Public lead insert with validation" on public.leads for insert with check (
  name is not null and length(trim(name)) > 0 and
  email is not null and email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' and
  phone is not null and length(trim(phone)) >= 7
);
