create table if not exists public.enquiries (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text not null,
  service text,
  message text not null,
  created_at timestamptz default now() not null
);

alter table public.enquiries enable row level security;

create policy "Allow anonymous insert to enquiries" 
on public.enquiries 
for insert 
to anon 
with check (true);

create policy "Allow authenticated read enquiries" 
on public.enquiries 
for select 
to authenticated 
using (true);
