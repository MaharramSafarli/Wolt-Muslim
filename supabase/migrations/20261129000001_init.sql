-- =====================================================================================
-- Halal Go — database schema, security (Row Level Security) and server functions.
--
-- Security model
--   * Every table has RLS. Table privileges for the `anon` / `authenticated` roles are
--     revoked and then granted column by column, so the apps can only touch what is listed.
--   * Orders, couriers, notifications and push tokens have NO direct write access at all:
--     the only way to change them is the SECURITY DEFINER functions below, which check
--     who is calling, their role/status and the current order status — and compute all
--     prices, fees and totals on the server from the `products` / `stores` tables.
--   * Internal helpers live in the `private` schema, which the API does not expose.
-- =====================================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to service_role;

-- ---------------------------------------------------------------- types
create type public.role as enum ('BUYER', 'COURIER', 'SELLER', 'ADMIN');
create type public.user_status as enum ('ACTIVE', 'PENDING', 'BLOCKED');
create type public.vehicle as enum ('BICYCLE', 'SCOOTER', 'CAR', 'FOOT');
create type public.store_type as enum ('RESTAURANT', 'STORE');
create type public.order_status as enum ('PLACED', 'PREPARING', 'READY', 'PICKED_UP', 'DELIVERED', 'CANCELLED', 'REJECTED');
create type public.application_status as enum ('NEW', 'CONTACTED', 'APPROVED', 'REJECTED');

-- ---------------------------------------------------------------- tables
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 80),
  phone text not null unique check (phone ~ '^\+994[0-9]{9}$'),
  role public.role not null default 'BUYER',
  status public.user_status not null default 'ACTIVE',
  created_at timestamptz not null default now()
);

create table public.couriers (
  id uuid primary key references public.profiles (id) on delete cascade,
  name text not null,
  phone text not null,
  vehicle public.vehicle not null default 'SCOOTER',
  is_online boolean not null default false,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  heading double precision,
  last_seen_at timestamptz
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id),
  name text not null check (char_length(trim(name)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 500),
  type public.store_type not null default 'RESTAURANT',
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  logo_url text check (char_length(logo_url) <= 500),
  cover_url text check (char_length(cover_url) <= 500),
  phone text check (char_length(phone) <= 20),
  address text not null default '' check (char_length(address) <= 200),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  delivery_fee integer not null default 199 check (delivery_fee between 0 and 10000),
  min_order integer not null default 0 check (min_order between 0 and 100000),
  avg_prep_minutes integer not null default 15 check (avg_prep_minutes between 1 and 180),
  delivery_radius_km numeric(5, 1) not null default 8 check (delivery_radius_km between 0.5 and 50),
  opens_at text not null default '09:00' check (opens_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  closes_at text not null default '23:00' check (closes_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  is_open boolean not null default false,
  is_active boolean not null default true,
  rating numeric(3, 1) not null default 0 check (rating between 0 and 10),
  rating_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index stores_owner_idx on public.stores (owner_id);

create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  sort integer not null default 0,
  unique (id, store_id)
);
create index menu_categories_store_idx on public.menu_categories (store_id);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete cascade,
  category_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 500),
  price integer not null check (price > 0 and price <= 1000000),
  image_url text check (char_length(image_url) <= 500),
  is_available boolean not null default true,
  sort integer not null default 0,
  -- a product can only be in a category of the same store
  foreign key (category_id, store_id) references public.menu_categories (id, store_id) on delete restrict
);
create index products_store_idx on public.products (store_id);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  label text not null default '' check (char_length(label) <= 40),
  street text not null check (char_length(trim(street)) between 1 and 200),
  details text check (char_length(details) <= 200),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);

create table public.favorites (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  store_id uuid not null references public.stores (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, store_id)
);

create sequence public.order_code_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code bigint not null unique default nextval('public.order_code_seq'),
  status public.order_status not null default 'PLACED',
  buyer_id uuid not null references public.profiles (id),
  buyer jsonb not null,                 -- {name, phone}
  store_id uuid not null references public.stores (id),
  seller_id uuid not null references public.profiles (id),
  store jsonb not null,                 -- {name, address, lat, lng, phone, logoUrl}
  courier_id uuid references public.profiles (id),
  courier jsonb,                        -- {name, phone, vehicle}
  items jsonb not null,                 -- [{productId, name, price, quantity, note}]
  subtotal integer not null,
  delivery_fee integer not null,
  discount integer not null default 0,
  total integer not null,
  courier_earning integer not null,
  promo_code text,
  payment_method text not null default 'CASH',
  address jsonb not null,               -- {street, details, lat, lng}
  note text,
  distance_km numeric(6, 1) not null,
  travel_minutes integer not null,
  route text,
  prep_minutes integer,
  estimated_delivery_at timestamptz,
  courier_lat double precision,
  courier_lng double precision,
  courier_heading double precision,
  courier_at timestamptz,
  arriving_notified boolean not null default false,
  placed_at timestamptz not null default now(),
  accepted_at timestamptz,
  ready_at timestamptz,
  assigned_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  store_rating smallint check (store_rating between 1 and 5),
  courier_rating smallint check (courier_rating between 1 and 5),
  review_comment text,
  check (total = subtotal + delivery_fee - discount and discount between 0 and subtotal)
);
create index orders_buyer_idx on public.orders (buyer_id, placed_at desc);
create index orders_seller_idx on public.orders (seller_id, placed_at desc);
create index orders_courier_idx on public.orders (courier_id, status);
create index orders_pool_idx on public.orders (status) where courier_id is null;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null default '',
  order_id uuid references public.orders (id) on delete set null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  business_name text not null check (char_length(trim(business_name)) between 2 and 120),
  contact_name text not null check (char_length(trim(contact_name)) between 2 and 80),
  phone text not null check (char_length(phone) between 9 and 20),
  email text check (char_length(email) <= 120),
  address text not null default '' check (char_length(address) <= 200),
  category text not null default '' check (char_length(category) <= 60),
  message text check (char_length(message) <= 2000),
  status public.application_status not null default 'NEW',
  admin_note text check (char_length(admin_note) <= 500),
  store_id uuid references public.stores (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create table public.promo_codes (
  code text primary key check (code ~ '^[A-Z0-9]{3,20}$'),
  percent_off integer check (percent_off between 1 and 100),
  amount_off integer check (amount_off > 0),
  min_subtotal integer not null default 0 check (min_subtotal >= 0),
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (percent_off is not null or amount_off is not null)
);

create table public.push_tokens (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token text not null check (char_length(token) <= 4096),
  updated_at timestamptz not null default now()
);

-- Server settings used by the push trigger (functions URL + shared secret). Not reachable from the API.
create table private.settings (
  key text primary key,
  value text not null
);

-- ---------------------------------------------------------------- helpers (used by policies)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'ADMIN' and status = 'ACTIVE');
$$;

create or replace function public.is_active_role(r public.role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = r and status = 'ACTIVE');
$$;

create or replace function public.owns_store(s uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from stores st join profiles p on p.id = st.owner_id
    where st.id = s and st.owner_id = auth.uid() and p.status = 'ACTIVE'
  );
$$;

-- ---------------------------------------------------------------- private helpers
create or replace function private.fail(msg text) returns void
language plpgsql as $$ begin raise exception using message = msg, errcode = 'P0001'; end $$;

create or replace function private.try_uuid(t text) returns uuid
language plpgsql immutable as $$
begin
  return t::uuid;
exception when others then
  return null;
end $$;

create or replace function private.haversine_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

-- same formulas as packages/shared/src/geo.ts and eta.ts
create or replace function private.rough_minutes(km double precision) returns integer
language sql immutable as $$ select greatest(1, ceil(km * 1.3 / 18 * 60))::integer $$;

create or replace function private.delivery_fee(base integer, km double precision) returns integer
language sql immutable as $$ select (round((base + greatest(0, km - 2) * 50) / 10) * 10)::integer $$;

create or replace function private.azn(q integer) returns text
language sql immutable as $$ select replace(to_char(q / 100.0, 'FM999999990.00'), '.', ',') || ' ₼' $$;

create or replace function private.baku_time(t timestamptz) returns text
language sql stable as $$ select to_char(t at time zone 'Asia/Baku', 'HH24:MI') $$;

create or replace function private.is_open_now(s public.stores) returns boolean
language plpgsql stable as $$
declare
  cur integer := extract(hour from now() at time zone 'Asia/Baku') * 60 + extract(minute from now() at time zone 'Asia/Baku');
  op integer := split_part(s.opens_at, ':', 1)::integer * 60 + split_part(s.opens_at, ':', 2)::integer;
  cl integer := split_part(s.closes_at, ':', 1)::integer * 60 + split_part(s.closes_at, ':', 2)::integer;
begin
  if not s.is_open then return false; end if;
  if op = cl then return true; end if;
  if op < cl then return cur >= op and cur < cl; end if;
  return cur >= op or cur < cl;
end $$;

-- Best current delivery estimate (port of computeEta in packages/shared/src/eta.ts)
create or replace function private.compute_eta(o public.orders, avg_prep integer, pos_lat double precision default null, pos_lng double precision default null)
returns timestamptz language plpgsql stable as $$
declare
  slat double precision := (o.store ->> 'lat')::double precision;
  slng double precision := (o.store ->> 'lng')::double precision;
  blat double precision := (o.address ->> 'lat')::double precision;
  blng double precision := (o.address ->> 'lng')::double precision;
  straight integer := private.rough_minutes(private.haversine_km(slat, slng, blat, blng));
  ratio double precision := case when o.travel_minutes > 0 then o.travel_minutes::double precision / straight else 1 end;
  plat double precision := coalesce(pos_lat, o.courier_lat);
  plng double precision := coalesce(pos_lng, o.courier_lng);
  ready timestamptz;
  pickup timestamptz;
begin
  case o.status
    when 'PLACED' then
      return now() + make_interval(mins => avg_prep + o.travel_minutes + 3);
    when 'PREPARING', 'READY' then
      ready := case when o.status = 'READY' then now()
                    else greatest(now(), coalesce(o.accepted_at, now()) + make_interval(mins => coalesce(o.prep_minutes, avg_prep))) end;
      if o.courier_id is not null and plat is not null then
        pickup := greatest(ready, now() + make_interval(mins => greatest(1, round(private.rough_minutes(private.haversine_km(plat, plng, slat, slng)) * ratio))::integer));
      else
        pickup := ready + interval '3 minutes';
      end if;
      return pickup + make_interval(mins => o.travel_minutes + 1);
    when 'PICKED_UP' then
      if plat is null then return o.estimated_delivery_at; end if;
      return now() + make_interval(mins => greatest(1, round(private.rough_minutes(private.haversine_km(plat, plng, blat, blng)) * ratio))::integer + 1);
    else
      return null;
  end case;
end $$;

create or replace function private.notify(uid uuid, t text, b text, oid uuid default null) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, title, body, order_id) values (uid, left(t, 120), left(coalesce(b, ''), 500), oid);
$$;

create or replace function private.me() returns public.profiles
language sql stable security definer set search_path = public as $$
  select * from profiles where id = auth.uid();
$$;

create or replace function private.require(r public.role) returns public.profiles
language plpgsql stable security definer set search_path = public as $$
declare p profiles;
begin
  select * into p from profiles where id = auth.uid();
  if p.id is null then perform private.fail('Daxil olun'); end if;
  if p.status = 'BLOCKED' then perform private.fail('Hesabınız bloklanıb'); end if;
  if p.role <> r then perform private.fail('Bu əməliyyata icazə yoxdur'); end if;
  if p.status <> 'ACTIVE' then perform private.fail('Hesabınız hələ təsdiqlənməyib'); end if;
  return p;
end $$;

create or replace function private.promo_discount(p_code text, p_subtotal integer, p_buyer uuid,
  out discount integer, out code text, out message text)
language plpgsql stable security definer set search_path = public as $$
declare p promo_codes;
begin
  code := upper(trim(coalesce(p_code, '')));
  discount := 0;
  select * into p from promo_codes where promo_codes.code = promo_discount.code;
  if p.code is null or not p.is_active or (p.expires_at is not null and p.expires_at < now()) then
    message := 'Promo kod etibarlı deyil'; return;
  end if;
  if p_subtotal < p.min_subtotal then
    message := 'Minimum sifariş ' || private.azn(p.min_subtotal); return;
  end if;
  if exists (select 1 from orders o where o.buyer_id = p_buyer and o.promo_code = p.code and o.status not in ('CANCELLED', 'REJECTED')) then
    message := 'Bu promo koddan artıq istifadə etmisiniz'; return;
  end if;
  discount := least(p_subtotal, case when p.percent_off is not null then round(p_subtotal * p.percent_off / 100.0)::integer else p.amount_off end);
end $$;

-- ---------------------------------------------------------------- sign-up trigger
-- New logins (from the app's register screen) get a profile. Only BUYER (active) or COURIER
-- (waiting for approval) can be chosen; anything else becomes a BUYER. The phone comes from
-- the login e-mail (994XXXXXXXXX@phone.halalgo.app), not from user-editable metadata.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  ph text := '+' || split_part(coalesce(new.email, ''), '@', 1);
  nm text := left(trim(coalesce(meta ->> 'name', '')), 80);
  r public.role := case when meta ->> 'role' = 'COURIER' then 'COURIER' else 'BUYER' end;
  v public.vehicle := case when meta ->> 'vehicle' in ('BICYCLE', 'SCOOTER', 'CAR', 'FOOT') then (meta ->> 'vehicle')::public.vehicle else 'SCOOTER' end;
begin
  if ph !~ '^\+994[0-9]{9}$' or split_part(new.email, '@', 2) <> 'phone.halalgo.app' then
    raise exception 'Telefon nömrəsi düzgün deyil';
  end if;
  if char_length(nm) < 2 then nm := 'İstifadəçi'; end if;
  insert into profiles (id, name, phone, role, status) values (new.id, nm, ph, r, (case when r = 'COURIER' then 'PENDING' else 'ACTIVE' end)::public.user_status);
  if r = 'COURIER' then
    insert into couriers (id, name, phone, vehicle) values (new.id, nm, ph, v);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------- store guard
-- Store owners may edit their store, but only an admin may (de)activate it.
-- (SECURITY INVOKER on purpose: current_user is then the API role of the caller)
create or replace function private.stores_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    if new.is_active is distinct from old.is_active then
      raise exception using message = 'Məkanı yalnız admin aktiv/deaktiv edə bilər', errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger stores_guard before update on public.stores for each row execute function private.stores_guard();

-- ---------------------------------------------------------------- push trigger
-- Every new notification is sent to the user's phone through the `push` Edge Function (FCM).
-- Needs pg_net and the settings written by the deploy workflow; silently does nothing otherwise.
create or replace function private.send_push() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare
  tok text;
  url text;
  secret text;
begin
  select token into tok from push_tokens where user_id = new.user_id;
  if tok is null then return new; end if;
  select value into url from private.settings where key = 'functions_url';
  select value into secret from private.settings where key = 'push_secret';
  if url is null or secret is null then return new; end if;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)'
      using url || '/push',
            jsonb_build_object('token', tok, 'user_id', new.user_id, 'title', new.title, 'body', new.body, 'order_id', new.order_id),
            jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret);
  exception when others then
    raise warning 'push failed: %', sqlerrm;
  end;
  return new;
end $$;
create trigger notifications_push after insert on public.notifications for each row execute function private.send_push();

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
end $$;

-- =====================================================================================
-- Row Level Security + column privileges
-- =====================================================================================
alter table public.profiles enable row level security;
alter table public.couriers enable row level security;
alter table public.stores enable row level security;
alter table public.menu_categories enable row level security;
alter table public.products enable row level security;
alter table public.addresses enable row level security;
alter table public.favorites enable row level security;
alter table public.orders enable row level security;
alter table public.notifications enable row level security;
alter table public.partner_applications enable row level security;
alter table public.promo_codes enable row level security;
alter table public.push_tokens enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- profiles: own row (admins: all); only the name can be changed
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- couriers: read own (admins: all); changes only through courier_* functions
grant select on public.couriers to authenticated;
create policy couriers_select on public.couriers for select to authenticated using (id = auth.uid() or public.is_admin());

-- stores: everyone sees active stores; owner/admin edit (not owner, rating)
grant select on public.stores to anon, authenticated;
grant update (name, description, tags, logo_url, cover_url, phone, address, lat, lng, delivery_fee, min_order,
              avg_prep_minutes, delivery_radius_km, opens_at, closes_at, is_open, is_active) on public.stores to authenticated;
create policy stores_select on public.stores for select to anon, authenticated using (is_active or owner_id = auth.uid() or public.is_admin());
create policy stores_update on public.stores for update to authenticated using (public.owns_store(id) or public.is_admin()) with check (public.owns_store(id) or public.is_admin());

-- menu
grant select on public.menu_categories, public.products to anon, authenticated;
grant insert (store_id, name, sort), update (name, sort), delete on public.menu_categories to authenticated;
grant insert (store_id, category_id, name, description, price, image_url, is_available, sort),
      update (category_id, name, description, price, image_url, is_available, sort), delete on public.products to authenticated;
create policy categories_select on public.menu_categories for select to anon, authenticated using (true);
create policy categories_write on public.menu_categories for all to authenticated
  using (public.owns_store(store_id) or public.is_admin()) with check (public.owns_store(store_id) or public.is_admin());
create policy products_select on public.products for select to anon, authenticated using (true);
create policy products_write on public.products for all to authenticated
  using (public.owns_store(store_id) or public.is_admin()) with check (public.owns_store(store_id) or public.is_admin());

-- addresses / favorites: own rows
grant select, delete on public.addresses to authenticated;
grant insert (label, street, details, lat, lng), update (label, street, details, lat, lng) on public.addresses to authenticated;
create policy addresses_own on public.addresses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, delete on public.favorites to authenticated;
grant insert (store_id) on public.favorites to authenticated;
create policy favorites_own on public.favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- orders: read-only for the people involved; free orders are visible to approved couriers (the pool)
grant select on public.orders to authenticated;
create policy orders_select on public.orders for select to authenticated using (
  buyer_id = auth.uid() or seller_id = auth.uid() or courier_id = auth.uid() or public.is_admin()
  or (courier_id is null and status in ('PREPARING', 'READY') and public.is_active_role('COURIER'))
);

-- notifications: read own, mark as read
grant select, update (read) on public.notifications to authenticated;
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- partner applications: anyone can send one (status is always NEW); only admins read/update
grant insert (business_name, contact_name, phone, email, address, category, message) on public.partner_applications to anon, authenticated;
grant select, update (status, admin_note, updated_at) on public.partner_applications to authenticated;
create policy applications_insert on public.partner_applications for insert to anon, authenticated with check (status = 'NEW' and store_id is null);
create policy applications_admin_select on public.partner_applications for select to authenticated using (public.is_admin());
create policy applications_admin_update on public.partner_applications for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- promo codes: admins only (buyers check codes through check_promo)
grant select, insert, update, delete on public.promo_codes to authenticated;
create policy promo_admin on public.promo_codes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- push_tokens: no direct access (register_push_token / clear_push_token)

-- =====================================================================================
-- API functions (RPC). All SECURITY DEFINER: they run with full rights, so each one
-- checks the caller itself.
-- =====================================================================================

create or replace function public.check_promo(p_code text, p_subtotal integer)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  perform private.require('BUYER');
  select * into r from private.promo_discount(p_code, p_subtotal, auth.uid());
  if r.message is not null then return jsonb_build_object('valid', false, 'message', r.message); end if;
  return jsonb_build_object('valid', true, 'code', r.code, 'discount', r.discount);
end $$;

create or replace function public.place_order(
  p_store_id uuid, p_items jsonb, p_address jsonb, p_note text default null, p_promo_code text default null,
  p_travel_minutes integer default null, p_route text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  s stores;
  it jsonb;
  p products;
  qty integer;
  items jsonb := '[]'::jsonb;
  sub integer := 0;
  cnt integer := 0;
  km double precision;
  fee integer;
  disc integer := 0;
  promo text;
  r record;
  lat double precision;
  lng double precision;
  street text;
  straight integer;
  travel integer;
  o orders;
begin
  me := private.require('BUYER');
  if (select count(*) from orders where buyer_id = me.id and status in ('PLACED', 'PREPARING', 'READY', 'PICKED_UP')) >= 5 then
    perform private.fail('Çoxlu aktiv sifarişiniz var');
  end if;

  select * into s from stores where id = p_store_id for share;
  if s.id is null or not s.is_active then perform private.fail('Məkan tapılmadı'); end if;
  if not private.is_open_now(s) then perform private.fail('Məkan hazırda bağlıdır'); end if;

  begin
    lat := (p_address ->> 'lat')::double precision;
    lng := (p_address ->> 'lng')::double precision;
  exception when others then
    lat := null;
  end;
  street := left(trim(coalesce(p_address ->> 'street', '')), 200);
  if lat is null or lng is null or lat not between -90 and 90 or lng not between -180 and 180 or street = '' then
    perform private.fail('Ünvan düzgün deyil');
  end if;
  km := private.haversine_km(s.lat, s.lng, lat, lng);
  if km > s.delivery_radius_km then perform private.fail('Bu ünvana çatdırılma yoxdur'); end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    perform private.fail('Səbət boşdur');
  end if;
  for it in select value from jsonb_array_elements(p_items) loop
    qty := case when jsonb_typeof(it -> 'quantity') = 'number' then (it ->> 'quantity')::numeric::integer end;
    if qty is null or qty < 1 or qty > 50 then perform private.fail('Miqdar düzgün deyil'); end if;
    select * into p from products where id = private.try_uuid(it ->> 'product_id') and store_id = s.id;
    if p.id is null then perform private.fail('Məhsul tapılmadı'); end if;
    if not p.is_available then perform private.fail(format('"%s" hazırda mövcud deyil', p.name)); end if;
    -- prices always come from the menu, never from the app
    items := items || jsonb_build_object('productId', p.id, 'name', p.name, 'price', p.price, 'quantity', qty,
                                         'note', nullif(left(trim(coalesce(it ->> 'note', '')), 200), ''));
    sub := sub + p.price * qty;
    cnt := cnt + qty;
  end loop;
  if sub < s.min_order then perform private.fail('Minimum sifariş məbləği ' || private.azn(s.min_order)); end if;

  if nullif(trim(coalesce(p_promo_code, '')), '') is not null then
    select * into r from private.promo_discount(p_promo_code, sub, me.id);
    if r.message is not null then perform private.fail(r.message); end if;
    disc := r.discount;
    promo := r.code;
  end if;

  fee := private.delivery_fee(s.delivery_fee, km);
  -- road travel time measured by the app (OSRM), kept within a sane range for the distance
  straight := private.rough_minutes(km);
  travel := coalesce(p_travel_minutes, straight);
  travel := least(greatest(travel, ceil(km / 80 * 60)::integer, 1), straight * 3 + 15);

  insert into orders (status, buyer_id, buyer, store_id, seller_id, store, items, subtotal, delivery_fee, discount, total,
                      courier_earning, promo_code, address, note, distance_km, travel_minutes, route)
  values ('PLACED', me.id, jsonb_build_object('name', me.name, 'phone', me.phone), s.id, s.owner_id,
          jsonb_build_object('name', s.name, 'address', s.address, 'lat', s.lat, 'lng', s.lng, 'phone', s.phone, 'logoUrl', s.logo_url),
          items, sub, fee, disc, sub + fee - disc, greatest(150, fee), promo,
          jsonb_build_object('street', street, 'details', nullif(left(trim(coalesce(p_address ->> 'details', '')), 200), ''), 'lat', lat, 'lng', lng),
          nullif(left(trim(coalesce(p_note, '')), 500), ''), round(km::numeric, 1), travel,
          case when char_length(p_route) <= 50000 then p_route end)
  returning * into o;
  update orders set estimated_delivery_at = private.compute_eta(o, s.avg_prep_minutes) where id = o.id;

  perform private.notify(s.owner_id, 'Yeni sifariş #' || o.code, cnt || ' məhsul · ' || private.azn(o.total), o.id);
  return jsonb_build_object('id', o.id, 'code', o.code);
end $$;

-- ----- seller
create or replace function private.seller_order(p_order uuid) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  perform private.require('SELLER');
  select * into o from orders where id = p_order for update;
  if o.id is null or o.seller_id <> auth.uid() then perform private.fail('Sifariş tapılmadı'); end if;
  return o;
end $$;

create or replace function private.store_prep(p_store uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select avg_prep_minutes from stores where id = p_store), 15);
$$;

create or replace function private.eta_text(t timestamptz) returns text
language sql stable as $$ select case when t is null then '' else ' Təxmini çatdırılma: ' || private.baku_time(t) || '.' end $$;

create or replace function public.seller_accept(p_order uuid, p_prep_minutes integer) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  o := private.seller_order(p_order);
  if o.status <> 'PLACED' then perform private.fail('Sifariş artıq emal olunub'); end if;
  if p_prep_minutes is null or p_prep_minutes not between 1 and 180 then perform private.fail('Hazırlanma vaxtı düzgün deyil'); end if;
  update orders set status = 'PREPARING', accepted_at = now(), prep_minutes = p_prep_minutes where id = o.id returning * into o;
  update orders set estimated_delivery_at = private.compute_eta(o, private.store_prep(o.store_id)) where id = o.id returning * into o;
  perform private.notify(o.buyer_id, 'Sifarişiniz qəbul edildi', (o.store ->> 'name') || ' sifarişinizi hazırlayır.' || private.eta_text(o.estimated_delivery_at), o.id);
end $$;

create or replace function public.seller_reject(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  o := private.seller_order(p_order);
  if o.status <> 'PLACED' then perform private.fail('Sifariş artıq emal olunub'); end if;
  if char_length(trim(coalesce(p_reason, ''))) < 2 then perform private.fail('Səbəbi yazın'); end if;
  update orders set status = 'REJECTED', cancelled_at = now(), cancel_reason = left(trim(p_reason), 200), estimated_delivery_at = null
    where id = o.id returning * into o;
  perform private.notify(o.buyer_id, 'Sifariş rədd edildi', (o.store ->> 'name') || ': ' || o.cancel_reason, o.id);
end $$;

create or replace function public.seller_ready(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  o := private.seller_order(p_order);
  if o.status <> 'PREPARING' then perform private.fail('Sifariş hazırlanma mərhələsində deyil'); end if;
  update orders set status = 'READY', ready_at = now() where id = o.id returning * into o;
  update orders set estimated_delivery_at = private.compute_eta(o, private.store_prep(o.store_id)) where id = o.id;
  if o.courier_id is not null then
    perform private.notify(o.courier_id, 'Sifariş #' || o.code || ' hazırdır', (o.store ->> 'name') || ' — götürə bilərsiniz', o.id);
  end if;
end $$;

-- ----- courier
create or replace function public.courier_set_online(p_online boolean, p_lat double precision default null, p_lng double precision default null)
returns void language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  p := private.me();
  if p.id is null or p.role <> 'COURIER' then perform private.fail('Bu əməliyyata icazə yoxdur'); end if;
  if p_online then
    p := private.require('COURIER');
  end if;
  update couriers set is_online = p_online,
    lat = case when p_lat between -90 and 90 and p_lng between -180 and 180 then p_lat else lat end,
    lng = case when p_lat between -90 and 90 and p_lng between -180 and 180 then p_lng else lng end
  where id = p.id;  -- (last_seen_at is set by courier_location, which is throttled on it)
end $$;

create or replace function public.courier_claim(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  c couriers;
  o orders;
begin
  me := private.require('COURIER');
  -- lock the courier row: one claim at a time per courier
  select * into c from couriers where id = me.id for update;
  if not c.is_online then perform private.fail('Əvvəlcə onlayn olun'); end if;
  if exists (select 1 from orders where courier_id = me.id and status in ('PREPARING', 'READY', 'PICKED_UP')) then
    perform private.fail('Əvvəlcə aktiv çatdırılmanı tamamlayın');
  end if;
  select * into o from orders where id = p_order for update;
  if o.id is null then perform private.fail('Sifariş tapılmadı'); end if;
  if o.courier_id is not null then perform private.fail('Bu sifarişi artıq başqa kuryer götürüb'); end if;
  if o.status not in ('PREPARING', 'READY') then perform private.fail('Sifariş mövcud deyil'); end if;
  update orders set courier_id = me.id,
    courier = jsonb_build_object('name', c.name, 'phone', c.phone, 'vehicle', c.vehicle),
    assigned_at = now(), courier_lat = c.lat, courier_lng = c.lng, courier_heading = null,
    courier_at = case when c.lat is not null then now() end
  where id = o.id returning * into o;
  update orders set estimated_delivery_at = private.compute_eta(o, private.store_prep(o.store_id)) where id = o.id returning * into o;
  perform private.notify(o.buyer_id, 'Kuryer təyin edildi', c.name || ' sifarişinizi çatdıracaq.' || private.eta_text(o.estimated_delivery_at), o.id);
  perform private.notify(o.seller_id, 'Sifariş #' || o.code || ': kuryer təyin edildi', c.name || ' gəlir', o.id);
end $$;

create or replace function private.courier_order(p_order uuid) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  perform private.require('COURIER');
  select * into o from orders where id = p_order for update;
  if o.id is null or o.courier_id is distinct from auth.uid() then perform private.fail('Sifariş tapılmadı'); end if;
  return o;
end $$;

create or replace function public.courier_picked_up(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  mins integer;
begin
  o := private.courier_order(p_order);
  if o.status not in ('READY', 'PREPARING') then perform private.fail('Sifarişi götürmək mümkün deyil'); end if;
  update orders set status = 'PICKED_UP', picked_up_at = now(), ready_at = coalesce(ready_at, now()) where id = o.id returning * into o;
  update orders set estimated_delivery_at = private.compute_eta(o, private.store_prep(o.store_id)) where id = o.id returning * into o;
  mins := greatest(1, round(extract(epoch from o.estimated_delivery_at - now()) / 60))::integer;
  perform private.notify(o.buyer_id, 'Kuryer yoldadır', 'Sifarişiniz yoldadır' || coalesce(', təxminən ' || mins || ' dəq', '') || '.', o.id);
end $$;

create or replace function public.courier_delivered(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  o := private.courier_order(p_order);
  if o.status <> 'PICKED_UP' then perform private.fail('Sifariş hələ götürülməyib'); end if;
  update orders set status = 'DELIVERED', delivered_at = now(), estimated_delivery_at = now() where id = o.id returning * into o;
  perform private.notify(o.buyer_id, 'Sifariş çatdırıldı', 'Nuş olsun! Sifarişi qiymətləndirməyi unutmayın.', o.id);
  perform private.notify(o.seller_id, 'Sifariş #' || o.code || ' çatdırıldı', private.azn(o.total), o.id);
end $$;

-- GPS from the courier app (every ~5 s): courier position + live ETA on the active orders
create or replace function public.courier_location(p_lat double precision, p_lng double precision, p_heading double precision default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  c couriers;
  o orders;
  km double precision;
begin
  me := private.require('COURIER');
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    perform private.fail('Məkan düzgün deyil');
  end if;
  select * into c from couriers where id = me.id for update;
  if c.last_seen_at > now() - interval '2 seconds' then return; end if;  -- throttle
  update couriers set lat = p_lat, lng = p_lng, heading = p_heading, last_seen_at = now() where id = me.id;
  for o in select * from orders where courier_id = me.id and status in ('PREPARING', 'READY', 'PICKED_UP') for update loop
    km := private.haversine_km(p_lat, p_lng, (o.address ->> 'lat')::double precision, (o.address ->> 'lng')::double precision);
    update orders set courier_lat = p_lat, courier_lng = p_lng, courier_heading = p_heading, courier_at = now(),
      estimated_delivery_at = coalesce(private.compute_eta(o, private.store_prep(o.store_id), p_lat, p_lng), estimated_delivery_at),
      arriving_notified = arriving_notified or (status = 'PICKED_UP' and km <= 0.3)
    where id = o.id;
    if o.status = 'PICKED_UP' and not o.arriving_notified and km <= 0.3 then
      perform private.notify(o.buyer_id, 'Kuryer yaxınlaşır', 'Kuryer təxminən ' || private.rough_minutes(km) || ' dəqiqəyə çatacaq.', o.id);
    end if;
  end loop;
end $$;

-- ----- buyer
create or replace function public.buyer_cancel(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  perform private.require('BUYER');
  select * into o from orders where id = p_order for update;
  if o.id is null or o.buyer_id <> auth.uid() then perform private.fail('Sifariş tapılmadı'); end if;
  if o.status <> 'PLACED' then perform private.fail('Sifariş qəbul edildikdən sonra ləğv etmək olmur'); end if;
  update orders set status = 'CANCELLED', cancelled_at = now(), cancel_reason = 'Müştəri tərəfindən ləğv edildi', estimated_delivery_at = null
    where id = o.id returning * into o;
  perform private.notify(o.seller_id, 'Sifariş #' || o.code || ' ləğv edildi', o.cancel_reason, o.id);
end $$;

create or replace function public.rate_order(p_order uuid, p_store_rating integer, p_courier_rating integer default null, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  o orders;
  s stores;
begin
  perform private.require('BUYER');
  if p_store_rating is null or p_store_rating not between 1 and 5 or (p_courier_rating is not null and p_courier_rating not between 1 and 5) then
    perform private.fail('Qiymət 1–5 arasında olmalıdır');
  end if;
  select * into o from orders where id = p_order for update;
  if o.id is null or o.buyer_id <> auth.uid() then perform private.fail('Sifariş tapılmadı'); end if;
  if o.status <> 'DELIVERED' then perform private.fail('Yalnız çatdırılmış sifarişi qiymətləndirmək olar'); end if;
  if o.store_rating is not null then perform private.fail('Artıq qiymətləndirmisiniz'); end if;
  update orders set store_rating = p_store_rating, courier_rating = case when o.courier_id is not null then p_courier_rating end,
    review_comment = nullif(left(trim(coalesce(p_comment, '')), 500), '')
  where id = o.id;
  select * into s from stores where id = o.store_id for update;
  -- 1–5 stars → stores show a 10-point score
  update stores set rating_count = s.rating_count + 1,
    rating = round(((s.rating * s.rating_count + p_store_rating * 2) / (s.rating_count + 1))::numeric, 1)
  where id = s.id;
end $$;

-- ----- push tokens
create or replace function public.register_push_token(p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_token is null or char_length(p_token) not between 10 and 4096 then return; end if;
  delete from push_tokens where token = p_token and user_id <> auth.uid();  -- one phone, one account
  insert into push_tokens (user_id, token, updated_at) values (auth.uid(), p_token, now())
    on conflict (user_id) do update set token = excluded.token, updated_at = now();
end $$;

create or replace function public.clear_push_token() returns void
language sql security definer set search_path = public as $$
  delete from push_tokens where user_id = auth.uid();
$$;

-- ----- admin
create or replace function public.admin_cancel_order(p_order uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  perform private.require('ADMIN');
  select * into o from orders where id = p_order for update;
  if o.id is null then perform private.fail('Sifariş tapılmadı'); end if;
  if o.status not in ('PLACED', 'PREPARING', 'READY', 'PICKED_UP') then perform private.fail('Sifariş aktiv deyil'); end if;
  update orders set status = 'CANCELLED', cancelled_at = now(), estimated_delivery_at = null,
    cancel_reason = coalesce(nullif(left(trim(coalesce(p_reason, '')), 200), ''), 'Admin tərəfindən ləğv edildi')
  where id = o.id returning * into o;
  perform private.notify(o.seller_id, 'Sifariş #' || o.code || ' ləğv edildi', o.cancel_reason, o.id);
  if o.courier_id is not null then perform private.notify(o.courier_id, 'Sifariş #' || o.code || ' ləğv edildi', o.cancel_reason, o.id); end if;
  perform private.notify(o.buyer_id, 'Sifariş ləğv edildi', o.cancel_reason, o.id);
end $$;

create or replace function public.admin_set_user_status(p_user uuid, p_status public.user_status) returns void
language plpgsql security definer set search_path = public as $$
declare u profiles;
begin
  perform private.require('ADMIN');
  select * into u from profiles where id = p_user for update;
  if u.id is null then perform private.fail('İstifadəçi tapılmadı'); end if;
  if u.role = 'ADMIN' then perform private.fail('Admin hesabını dəyişmək olmaz'); end if;
  update profiles set status = p_status where id = u.id;
  if u.role = 'COURIER' and p_status <> 'ACTIVE' then update couriers set is_online = false where id = u.id; end if;
  if p_status = 'BLOCKED' then
    update stores set is_open = false where owner_id = u.id;
    delete from push_tokens where user_id = u.id;
  end if;
  if u.role = 'COURIER' and u.status = 'PENDING' and p_status = 'ACTIVE' then
    perform private.notify(u.id, 'Hesabınız təsdiqləndi', 'İndi onlayn olub sifariş qəbul edə bilərsiniz.');
  end if;
end $$;

-- ----- service role only (Edge Function admin-create-seller, deploy workflow, seed script)
create or replace function public.service_create_seller_store(p_owner uuid, p_owner_name text, p_store jsonb, p_application uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  u profiles;
  sid uuid;
begin
  select * into u from profiles where id = p_owner for update;
  if u.id is null then raise exception 'İstifadəçi tapılmadı'; end if;
  if u.role not in ('BUYER', 'SELLER') then raise exception 'Bu nömrə başqa hesabda istifadə olunur'; end if;
  if u.role = 'BUYER' and exists (select 1 from orders where buyer_id = u.id) then raise exception 'Bu nömrə başqa hesabda istifadə olunur'; end if;
  update profiles set role = 'SELLER', status = 'ACTIVE', name = coalesce(nullif(trim(p_owner_name), ''), name) where id = u.id;
  insert into stores (owner_id, name, type, tags, phone, address, lat, lng, delivery_fee, min_order, is_open)
  values (u.id, trim(p_store ->> 'name'), coalesce((p_store ->> 'type')::store_type, 'RESTAURANT'),
          coalesce(array(select jsonb_array_elements_text(p_store -> 'tags')), '{}'),
          coalesce(p_store ->> 'phone', u.phone), coalesce(p_store ->> 'address', ''),
          (p_store ->> 'lat')::double precision, (p_store ->> 'lng')::double precision,
          coalesce((p_store ->> 'delivery_fee')::integer, 199), coalesce((p_store ->> 'min_order')::integer, 0), false)
  returning id into sid;
  if p_application is not null then
    update partner_applications set status = 'APPROVED', store_id = sid, updated_at = now() where id = p_application;
  end if;
  return sid;
end $$;

create or replace function public.service_set_role(p_user uuid, p_role public.role) returns void
language sql security definer set search_path = public as $$
  update profiles set role = p_role, status = 'ACTIVE' where id = p_user;
$$;

create or replace function public.service_set_setting(p_key text, p_value text) returns void
language sql security definer set search_path = public, private as $$
  insert into private.settings (key, value) values (p_key, p_value) on conflict (key) do update set value = excluded.value;
$$;

-- ---------------------------------------------------------------- function privileges
-- Supabase grants EXECUTE on new functions to everyone by default; take it back and grant explicitly.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
-- storage policies (run as the user) need this one helper
grant usage on schema private to authenticated;
grant execute on function private.try_uuid(text) to authenticated;
grant execute on function public.is_admin(), public.is_active_role(public.role), public.owns_store(uuid) to anon, authenticated;
grant execute on function
  public.check_promo(text, integer),
  public.place_order(uuid, jsonb, jsonb, text, text, integer, text),
  public.seller_accept(uuid, integer), public.seller_reject(uuid, text), public.seller_ready(uuid),
  public.courier_set_online(boolean, double precision, double precision), public.courier_claim(uuid),
  public.courier_picked_up(uuid), public.courier_delivered(uuid),
  public.courier_location(double precision, double precision, double precision),
  public.buyer_cancel(uuid), public.rate_order(uuid, integer, integer, text),
  public.register_push_token(text), public.clear_push_token(),
  public.admin_cancel_order(uuid, text), public.admin_set_user_status(uuid, public.user_status)
to authenticated;
grant execute on function public.service_create_seller_store(uuid, text, jsonb, uuid), public.service_set_role(uuid, public.role),
  public.service_set_setting(text, text) to service_role;
-- the private helpers themselves stay non-executable for API roles; SECURITY DEFINER callers own them
grant execute on all functions in schema private to service_role;
grant execute on function private.try_uuid(text) to authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------- realtime
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  alter publication supabase_realtime add table public.orders, public.notifications, public.profiles, public.couriers,
    public.stores, public.menu_categories, public.products, public.partner_applications, public.addresses, public.favorites,
    public.promo_codes;
end $$;

-- ---------------------------------------------------------------- storage (store photos)
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    begin
      insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('store-images', 'store-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
      on conflict (id) do nothing;
    exception when undefined_column then  -- very old storage schema (local tests only)
      insert into storage.buckets (id, name, public) values ('store-images', 'store-images', true) on conflict (id) do nothing;
    end;

    execute $p$create policy store_images_insert on storage.objects for insert to authenticated with check (
      bucket_id = 'store-images' and (storage.foldername(name))[1] = 'stores'
      and (public.owns_store(private.try_uuid((storage.foldername(name))[2])) or public.is_admin()))$p$;
    execute $p$create policy store_images_update on storage.objects for update to authenticated using (
      bucket_id = 'store-images' and (storage.foldername(name))[1] = 'stores'
      and (public.owns_store(private.try_uuid((storage.foldername(name))[2])) or public.is_admin()))$p$;
    execute $p$create policy store_images_delete on storage.objects for delete to authenticated using (
      bucket_id = 'store-images' and (storage.foldername(name))[1] = 'stores'
      and (public.owns_store(private.try_uuid((storage.foldername(name))[2])) or public.is_admin()))$p$;
  end if;
end $$;
