create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  slug text unique not null,
  created_at timestamptz default now()
);

create table if not exists public.products (
  id uuid default gen_random_uuid() primary key,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  description text,
  price decimal(10,2) not null,
  images text[] default '{}',
  sizes text[] default '{}',
  colors text[] default '{}',
  is_featured boolean default false,
  created_at timestamptz default now()
);

alter table public.categories enable row level security;
alter table public.products enable row level security;

create policy "Allow public read access to categories" 
  on public.categories for select using (true);

create policy "Allow public read access to products" 
  on public.products for select using (true);