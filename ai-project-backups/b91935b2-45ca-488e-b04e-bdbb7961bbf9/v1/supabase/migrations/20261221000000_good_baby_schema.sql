create type user_role as enum ('guest', 'customer', 'store_manager', 'admin');

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  email text unique not null,
  mobile text,
  role user_role default 'customer' not null,
  created_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.profiles enable row level security;

-- Helper function to check admin status without triggering RLS recursion.
-- SECURITY DEFINER ensures the function bypasses RLS on the profiles table.
create or replace function public.is_admin(p_uid uuid) returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles where id = p_uid and role = 'admin'
  );
$$;

create table if not exists public.projects (
  id uuid default gen_random_uuid() primary key,
  customer_name text not null,
  email text not null,
  mobile text not null,
  project_summary text not null,
  status text default 'pending_review' not null,
  confirmed_at timestamptz,
  created_at timestamptz default timezone('utc'::text, now()) not null
);
alter table public.projects enable row level security;

-- Public lead intake: allow inserts but rely on route‑level rate limiting, strict validation,
-- CAPTCHA/bot detection and never expose a service‑role key in client code.
create policy "Allow public submission of projects" on public.projects for insert with check (true);

create policy "Allow admin and managers to view projects" on public.projects for select using (
  exists (
    select 1 from public.profiles 
    where profiles.id = auth.uid() 
    and profiles.role in ('admin', 'store_manager')
  )
);

create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Admins can manage all profiles" on public.profiles using (public.is_admin(auth.uid()));