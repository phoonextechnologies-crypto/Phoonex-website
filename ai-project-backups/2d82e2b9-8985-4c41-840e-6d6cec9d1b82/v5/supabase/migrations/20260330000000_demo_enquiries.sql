create table if not exists public.demo_enquiries (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz default now() not null
);

alter table public.demo_enquiries enable row level security;

create policy "Allow anonymous insert on demo_enquiries" 
on public.demo_enquiries 
for insert 
to anon 
with check (
  length(name) <= 255 and
  length(email) <= 255 and
  length(message) <= 2000 and
  email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
);

create policy "Allow service role full access on demo_enquiries" 
on public.demo_enquiries 
for all 
to service_role 
using (true) 
wit check (true);
