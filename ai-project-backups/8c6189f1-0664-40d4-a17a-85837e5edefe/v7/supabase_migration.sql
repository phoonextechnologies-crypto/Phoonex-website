-- PHOONEX Real Estate Database Migration

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  role text not null check (role in ('Admin', 'Manager', 'Sales Agent')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.properties (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  location text not null,
  budget numeric not null,
  size_sqft integer not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.leads (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text not null,
  phone text not null,
  budget numeric,
  location text,
  size_sqft integer,
  status text default 'New' check (status in ('New', 'Contacted', 'Qualified', 'Closed')),
  assigned_agent uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.leads enable row level security;

create policy "Allow public read for properties" on public.properties for select using (true);

create policy "Allow authenticated users to read leads" on public.leads for select
  using (
    auth.uid() in (select id from public.profiles where role in ('Admin', 'Manager'))
    or assigned_agent = auth.uid()
  );

create policy "Allow lead creation by anyone" on public.leads for insert with check (true);
