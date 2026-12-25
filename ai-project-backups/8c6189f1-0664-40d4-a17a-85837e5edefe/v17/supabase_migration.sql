-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table linked to Supabase Auth
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text not null,
  role text not null check (role in ('admin', 'manager', 'sales_agent')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Properties table
create table public.properties (
  id uuid default uuid_generate_v4() primary key,
  title text not null,
  location text not null,
  price numeric not null,
  bedrooms int not null,
  size_sqft int not null,
  status text default 'available' check (status in ('available', 'sold', 'pending')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Leads table
create table public.leads (
  id uuid default uuid_generate_v4() primary key,
  name text not null check (length(trim(name)) > 0 and length(name) <= 100),
  email text not null check (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  phone text not null check (length(trim(phone)) >= 7 and length(phone) <= 20),
  budget numeric,
  location text,
  property_size text,
  status text default 'new' check (status in ('new', 'qualified', 'contacted', 'closed')),
  assigned_agent_id uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.leads enable row level security;

-- RLS Policies
create policy "Allow public read access to properties" on public.properties for select using (true);

create policy "Allow users to view own profile" on public.profiles for select using (auth.uid() = id);

create policy "Allow admin/manager full lead access" on public.leads for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'manager'))
);

create policy "Allow agents to view assigned leads" on public.leads for select using (
  assigned_agent_id = auth.uid()
);

-- Restrict public lead insertion to explicit allowed initial values and require backend/edge function validation or CAPTCHA verification token flag
create policy "Allow restricted public lead creation" on public.leads for for insert 
with check (
  status = 'new' 
  and assigned_agent_id is null
);

-- Trigger for new user signup profile creation
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', 'User'), coalesce(new.raw_user_meta_data->>'role', 'sales_agent'));
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
