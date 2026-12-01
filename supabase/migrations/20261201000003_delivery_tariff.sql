-- Delivery prices set by the admin (one row). Every order's delivery fee and courier pay are
-- calculated on the server from this tariff and the distance store → customer.
create table public.delivery_settings (
  id boolean primary key default true check (id),
  base_fee integer not null default 150 check (base_fee between 0 and 10000),           -- qəpik, covers the first included_km
  included_km numeric(4, 1) not null default 2 check (included_km between 0 and 50),
  per_km_fee integer not null default 50 check (per_km_fee between 0 and 5000),         -- qəpik per km after that
  max_fee integer not null default 1000 check (max_fee between 0 and 20000),            -- cap for the customer
  max_distance_km numeric(4, 1) not null default 10 check (max_distance_km between 0.5 and 50),
  courier_base integer not null default 150 check (courier_base between 0 and 10000),   -- courier pay per delivery
  courier_per_km integer not null default 40 check (courier_per_km between 0 and 5000),
  updated_at timestamptz not null default now()
);
insert into public.delivery_settings (id) values (true);

alter table public.delivery_settings enable row level security;
revoke all on public.delivery_settings from anon, authenticated;
grant select on public.delivery_settings to anon, authenticated;   -- apps show the fee before ordering
grant update (base_fee, included_km, per_km_fee, max_fee, max_distance_km, courier_base, courier_per_km, updated_at)
  on public.delivery_settings to authenticated;
grant all on public.delivery_settings to service_role;
create policy delivery_settings_select on public.delivery_settings for select to anon, authenticated using (true);
create policy delivery_settings_admin on public.delivery_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

do $$
begin
  alter publication supabase_realtime add table public.delivery_settings;
exception when others then null;
end $$;

-- fee for the customer: base for the first km, then per km, capped; rounded to 10 qəpik
-- (the `base` argument — the old per-store fee — is no longer used)
create or replace function private.delivery_fee(base integer, km double precision) returns integer
language sql stable security definer set search_path = public as $$
  select (round(least(t.max_fee, t.base_fee + greatest(0, km - t.included_km) * t.per_km_fee) / 10.0) * 10)::integer
  from delivery_settings t where t.id;
$$;

create or replace function private.courier_pay(km double precision) returns integer
language sql stable security definer set search_path = public as $$
  select (round((t.courier_base + km * t.courier_per_km) / 10.0) * 10)::integer from delivery_settings t where t.id;
$$;
revoke execute on function private.courier_pay(double precision) from public, anon, authenticated;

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
  if km > least(s.delivery_radius_km, (select max_distance_km from delivery_settings where id)) then perform private.fail('Bu ünvana çatdırılma yoxdur'); end if;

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

  fee := private.delivery_fee(s.delivery_fee, km);  -- admin tariff (delivery_settings)
  -- road travel time measured by the app (OSRM), kept within a sane range for the distance
  straight := private.rough_minutes(km);
  travel := coalesce(p_travel_minutes, straight);
  travel := least(greatest(travel, ceil(km / 80 * 60)::integer, 1), straight * 3 + 15);

  insert into orders (status, buyer_id, buyer, store_id, seller_id, store, items, subtotal, delivery_fee, discount, total,
                      courier_earning, promo_code, address, note, distance_km, travel_minutes, route)
  values ('PLACED', me.id, jsonb_build_object('name', me.name, 'phone', me.phone), s.id, s.owner_id,
          jsonb_build_object('name', s.name, 'address', s.address, 'lat', s.lat, 'lng', s.lng, 'phone', s.phone, 'logoUrl', s.logo_url),
          items, sub, fee, disc, sub + fee - disc, private.courier_pay(km), promo,
          jsonb_build_object('street', street, 'details', nullif(left(trim(coalesce(p_address ->> 'details', '')), 200), ''), 'lat', lat, 'lng', lng),
          nullif(left(trim(coalesce(p_note, '')), 500), ''), round(km::numeric, 1), travel,
          case when char_length(p_route) <= 50000 then p_route end)
  returning * into o;
  update orders set estimated_delivery_at = private.compute_eta(o, s.avg_prep_minutes) where id = o.id;

  perform private.notify(s.owner_id, 'Yeni sifariş #' || o.code, cnt || ' məhsul · ' || private.azn(o.total), o.id);
  return jsonb_build_object('id', o.id, 'code', o.code);
end $$;

