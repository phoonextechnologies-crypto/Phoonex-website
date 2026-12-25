-- Create leads table
create table public.leads (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  email text not null,
  phone text not null,
  budget numeric,
  location text,
  status text default 'new',
  assigned_agent uuid references auth.users(id),
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Enable row level security
alter table public.leads enable row level security;

-- Note: Modifying tables inside the auth schema is discouraged and often forbidden by Supabase managed permissions.
-- Custom user roles/profiles should be stored in a public table (e.g. public.profiles) rather than auth.users or auth.profiles.

-- Policies
-- Admin: full access
create policy "admin full access" on public.leads for all
  using (auth.role() = 'admin');

-- Manager: can select and update any lead
create policy "manager select" on public.leads for select
  using (auth.role() = 'manager');
create policy "manager update" on public.leads for update
  using (auth.role() = 'manager');

-- Sales Agent: can select and update only own leads
create policy "agent select own" on public.leads for select
  using (auth.role() = 'sales_agent' and assigned_agent = auth.uid());
create policy "agent update own" on public.leads for update
  using (auth.role() = 'sales_agent' and assigned_agent = auth.uid());

-- Insert policy for Sales Agent (they can create leads assigned to themselves)
create policy "agent insert own" on public.leads for insert
  with check (auth.role() = 'sales_agent' and assigned_agent = auth.uid());

-- Allow Admin to insert any lead
create policy "admin insert" on public.leads for insert
  with check (auth.role() = 'admin');

-- Ensure timestamps are updated with explicit secure search_path
create or replace function public.update_timestamp()
returns trigger 
security definer
set search_path = public, pg_temp
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_timestamp
before update on public.leads
for each row execute function public.update_timestamp();
