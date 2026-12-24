-- 20231224_create_tables.sql
create schema if not exists public;

-- Profiles table (extends Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id),
  full_name text,
  role text check (role in ('admin','manager','sales_agent')) not null default 'sales_agent',
  created_at timestamp with time zone default now()
);

-- Leads table
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null,
  budget numeric,
  location text,
  status text check (status in ('new','contacted','qualified','lost')) default 'new',
  assigned_agent uuid references public.profiles(id),
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Row Level Security
alter table public.leads enable row level security;

-- RLS Policies
create policy "admin full access" on public.leads for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

create policy "manager read" on public.leads for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'manager')
);

create policy "manager update status" on public.leads for update using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'manager')
);

create policy "sales_agent own leads" on public.leads for all using (
  assigned_agent = auth.uid()
);

-- Trigger to keep updated_at fresh
create or replace function public.update_updated_at()
returns trigger language plpgsql as $$
begin
  NEW.updated_at = now();
  return NEW;
end;
$$;

create trigger trg_update_updated_at
before update on public.leads
for each row execute function public.update_updated_at();