-- ============================================================================
-- ShipNote Database Schema (Idempotent - An toàn khi chạy lại nhiều lần)
-- Chạy file này trong Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Extensions
create extension if not exists pgcrypto;

-- 2. Bảng profiles (liên kết 1-1 với auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  telegram_chat_id text,
  telegram_username text,
  shop_name text,
  created_at timestamptz not null default now()
);

-- Đảm bảo cột shop_name tồn tại nếu bảng đã được tạo từ trước
alter table public.profiles add column if not exists shop_name text;

-- 3. Trigger tự động tạo profile khi user mới đăng ký
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, shop_name)
  values (new.id, nullif(trim(coalesce(new.raw_user_meta_data ->> 'shop_name', '')), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profile cho các user đã tồn tại (nếu có)
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- 4. Bảng orders (lưu đơn giao hàng của từng chủ shop)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  customer_name text not null,
  phone text not null default '',
  address text not null default '',
  note text not null default '',
  delivery_date date not null,
  delivery_time_slot text not null default '',
  cod_amount bigint not null default 0 check (cod_amount >= 0),
  is_paid boolean not null default false,
  is_packed boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'delivering', 'delivered', 'cancelled')),
  reminded_before_1_day boolean not null default false,
  reminded_same_day boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders add column if not exists updated_at timestamptz not null default now();

-- Trigger tự động cập nhật updated_at trên bảng orders
create or replace function public.set_orders_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_orders_updated_at();

-- Indexes tối ưu truy vấn dashboard và cron job nhắc lịch
create index if not exists idx_orders_user_delivery
  on public.orders (user_id, delivery_date);

create index if not exists idx_orders_pending_reminders
  on public.orders (status, delivery_date)
  where status = 'pending';

-- 5. Bật Row Level Security (RLS) cho cả 2 bảng
alter table public.profiles enable row level security;
alter table public.orders enable row level security;

-- Policies cho bảng profiles: user chỉ đọc/ghi dữ liệu của chính mình (id = auth.uid())
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  using (id = auth.uid());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- Policies cho bảng orders: user chỉ đọc/ghi dữ liệu có user_id = auth.uid()
drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own"
  on public.orders
  for select
  using (user_id = auth.uid());

drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own"
  on public.orders
  for insert
  with check (user_id = auth.uid());

drop policy if exists "orders_update_own" on public.orders;
create policy "orders_update_own"
  on public.orders
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "orders_delete_own" on public.orders;
create policy "orders_delete_own"
  on public.orders
  for delete
  using (user_id = auth.uid());
