-- PHOONEX Secure Database Schema for BabyBites E-Commerce

do $$
begin
    if not exists (select 1 from pg_type where typname = 'user_role') then
        create type user_role as enum ('admin', 'manager', 'sales_agent');
    end if;
    if not exists (select 1 from pg_type where typname = 'order_status') then
        create type order_status as enum ('pending', 'processing', 'shipped', 'delivered', 'cancelled');
    end if;
end
$$;

create table if not exists public.profiles (
    id uuid references auth.users on delete cascade primary key,
    full_name text not null,
    email text not null unique,
    role user_role not null default 'sales_agent',
    created_at timestamptz not null default now()
);

-- Secure role lookup function
create or replace function public.get_user_role(user_id uuid)
returns user_role
language sql
security definer
set search_path = public
as $$
    select role from public.profiles where id = user_id;
$$;

-- Auto-create profile trigger
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id, full_name, email, role)
    values (
        new.id,
        coalesce(new.raw_user_meta_data->>'full_name', 'New User'),
        new.email,
        'sales_agent'
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- Products Table
create table if not exists public.products (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    description text,
    price numeric(10,2) not null,
    age_group text not null,
    ingredients text[] not null,
    stock integer not null default 0,
    image_url text,
    created_at timestamptz not null default now()
);

-- Orders Table
create table if not exists public.orders (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references public.profiles(id) on delete cascade,
    total_amount numeric(10,2) not null,
    status order_status not null default 'pending',
    shipping_address jsonb not null,
    payment_id text,
    created_at timestamptz not null default now()
);

-- Order Items Table
create table if not exists public.order_items (
    id uuid primary key default gen_random_uuid(),
    order_id uuid references public.orders(id) on delete cascade,
    product_id uuid references public.products(id),
    quantity integer not null,
    price numeric(10,2) not null
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- RLS Policies
drop policy if exists "Allow public read access to products" on public.products;
create policy "Allow public read access to products" on public.products
    for select using (true);

drop policy if exists "Allow users to view own profile" on public.profiles;
create policy "Allow users to view own profile" on public.profiles
    for select using (auth.uid() = id);

drop policy if exists "Allow users to view own orders" on public.orders;
create policy "Allow users to view own orders" on public.orders
    for select using (auth.uid() = user_id);

drop policy if exists "Allow users to insert own orders" on public.orders;
create policy "Allow users to insert own orders" on public.orders
    for insert with check (auth.uid() = user_id);
