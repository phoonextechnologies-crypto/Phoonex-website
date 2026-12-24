-- PHOONEX Initial Schema Migration

create type user_role as enum ('admin', 'manager', 'sales_agent');
create type lead_status as enum ('new', 'qualified', 'contacted', 'closed');

create table profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  role user_role not null default 'sales_agent',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table properties (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  location text not null,
  price numeric not null,
  bedrooms int not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table leads (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text not null,
  phone text not null,
  budget numeric,
  location text,
  status lead_status default 'new',
  assigned_agent uuid references profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table profiles enable row level security;
alter table properties enable row level security;
alter table leads enable row level security;

create policy "Public profiles read access" on profiles for select using (true);
create policy "Properties read access" on properties for select using (true);

create policy "Leads access control" on leads for all using (
  auth.uid() in (select id from profiles where role in ('admin', 'manager'))
  or assigned_agent = auth.uid()
);
