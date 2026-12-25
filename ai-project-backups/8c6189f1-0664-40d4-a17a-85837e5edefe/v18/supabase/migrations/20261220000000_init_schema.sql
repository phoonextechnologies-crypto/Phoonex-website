-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Create profiles table linked to auth.users
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text,
  role text not null default 'sales_agent' check (role in ('admin', 'manager', 'sales_agent')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

-- Create security definer helper function to check user roles without causing infinite recursion in RLS policies
create or replace function public.get_user_role(user_id uuid)
returns text
language sql
securing definer
set search_path = ''
stable
as $$
  select role from public.profiles where id = user_id;
$$;

-- Alternative helper to check if user is admin or manager
create or replace function public.is_admin_or_manager(user_id uuid)
returns boolean
language sql
securing definer
set search_path = ''
stable
as $$
  select coalesce(role in ('admin', 'manager'), false) from public.profiles where id = user_id;
$$;

-- Create properties table
create table public.properties (
  id uuid default uuid_generate_v4() primary key,
  title text not null,
  location text not null,
  price numeric not null,
  bedrooms int not null,
  size_sqft int not null,
  status text not null default 'available',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.properties enable row level security;

-- Create leads table
create table public.leads (
  id uuid default uuid_generate_v4() primary key,
  full_name text not null check (length(trim(full_name)) >= 2 and length(full_name) <= 100),
  email text not null check (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  phone text not null check (phone ~* '^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$'),
  budget numeric,
  location text,
  property_size text,
  status text not null default 'new',
  assigned_agent_id uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.leads enable row level security;

-- Security trigger for new user signup (default to sales_agent)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', 'User'), 'sales_agent');
  return new;
end;
$$
;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- RLS Policies
create policy "Users can view their own profile or admins/managers can view all" on public.profiles
  for select using (
    auth.uid() = id
    or (select public.is_admin_or_manager(auth.uid()))
  );

create policy "Properties are viewable by everyone" on public.properties
  for select using (true);

create policy "Properties insert/update for admin and manager" on public.properties
  for all using (
    (select public.is_admin_or_manager(auth.uid()))
  );

create policy "Leads viewable by admin/manager or assigned agent" on public.leads
  for select using (
    (select public.is_admin_or_manager(auth.uid()))
    or assigned_agent_id = auth.uid()
  );

-- Secure public lead intake: require verified submissions, status must be 'new', and prevent assignment spoofing
create policy "Leads insert via validated public intake" on public.leads
  for insert with check (
    status = 'new'
    and assigned_agent_id is null
    and full_name is not null
    and email is not null
    and phone is not null
  );

create policy "Leads update by admin/manager or assigned agent" on public.leads
  for update using (
    (select public.is_admin_or_manager(auth.uid()))
    or assigned_agent_id = auth.uid()
  );
