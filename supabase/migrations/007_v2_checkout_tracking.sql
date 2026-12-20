-- LUXCHINA v2 checkout and tracking foundation.
-- Additive/idempotent: preserves existing orders and legacy order numbers.
BEGIN;

-- Extend the existing customer profile for phone-based account lookup.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='profiles_full_name_check' AND conrelid='public.profiles'::regclass) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_full_name_check CHECK (full_name IS NULL OR char_length(full_name) <= 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='profiles_phone_format' AND conrelid='public.profiles'::regclass) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_phone_format CHECK (phone IS NULL OR phone ~ '^\\+992[0-9]{9}$');
  END IF;
END $$;

-- Add v2 checkout fields. Legacy rows get zero fees; new orders may store NULL + pending.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_method text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_details jsonb;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_fee numeric(12,2);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS international_shipping_fee numeric(12,2);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_fee_pending boolean NOT NULL DEFAULT false;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS international_fee_pending boolean NOT NULL DEFAULT false;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS idempotency_key uuid;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS cargo_weight_kg numeric(12,3);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS cargo_weight_is_actual boolean NOT NULL DEFAULT false;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS cargo_rate_per_kg numeric(12,2);

UPDATE public.orders
SET delivery_fee = 0
WHERE delivery_fee IS NULL AND delivery_fee_pending = false;
UPDATE public.orders
SET international_shipping_fee = 0
WHERE international_shipping_fee IS NULL AND international_fee_pending = false;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_user_id_fkey' AND conrelid='public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_delivery_method_check' AND conrelid='public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_delivery_method_check CHECK (delivery_method IS NULL OR delivery_method IN ('pickup','address'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_delivery_fee_check' AND conrelid='public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_delivery_fee_check CHECK (delivery_fee IS NULL OR delivery_fee >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_international_shipping_fee_check' AND conrelid='public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_international_shipping_fee_check CHECK (international_shipping_fee IS NULL OR international_shipping_fee >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_delivery_fee_consistent' AND conrelid='public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_delivery_fee_consistent CHECK ((delivery_fee_pending AND delivery_fee IS NULL) OR (NOT delivery_fee_pending AND delivery_fee IS NOT NULL));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_intl_fee_consistent' AND conrelid='public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_intl_fee_consistent CHECK ((international_fee_pending AND international_shipping_fee IS NULL) OR (NOT international_fee_pending AND international_shipping_fee IS NOT NULL));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_cargo_weight_kg_check' AND conrelid='public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_cargo_weight_kg_check CHECK (cargo_weight_kg IS NULL OR (cargo_weight_kg > 0 AND cargo_weight_kg < 100000));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_cargo_rate_per_kg_check' AND conrelid='public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_cargo_rate_per_kg_check CHECK (cargo_rate_per_kg IS NULL OR cargo_rate_per_kg >= 0);
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS orders_user_id_idempotency_key_uidx
  ON public.orders(user_id,idempotency_key)
  WHERE user_id IS NOT NULL AND idempotency_key IS NOT NULL;

-- Private counter: only SECURITY DEFINER checkout code can access it.
CREATE TABLE IF NOT EXISTS public.order_number_counters (
  year integer PRIMARY KEY,
  last_value integer NOT NULL DEFAULT 0
);
ALTER TABLE public.order_number_counters ENABLE ROW LEVEL SECURITY;

-- Per-product weights; public read, admin write.
CREATE TABLE IF NOT EXISTS public.product_weights (
  product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  weight_kg numeric NOT NULL CHECK (weight_kg > 0 AND weight_kg <= 1000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.product_weights ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS product_weights_updated_at_idx ON public.product_weights(updated_at);

-- Public settings are strictly whitelisted and must never contain secrets.
CREATE TABLE IF NOT EXISTS public.website_settings (
  key text PRIMARY KEY CHECK (char_length(key) BETWEEN 1 AND 100),
  value jsonb NOT NULL CHECK (char_length(value::text) <= 2000),
  is_public boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT website_settings_key_not_secret CHECK (key !~* '(secret|passw|token|service_role|private|api[_-]?key)'),
  CONSTRAINT website_settings_public_whitelist CHECK (
    NOT is_public OR key IN ('whatsapp_number','pickup_point','contact_phone','contact_address','working_hours','delivery_fee_address','international_rate_per_kg')
  )
);
ALTER TABLE public.website_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.website_settings(key,value,is_public)
VALUES ('international_rate_per_kg','35'::jsonb,true)
ON CONFLICT (key) DO NOTHING;

-- Tracking lookup and event history.
CREATE TABLE IF NOT EXISTS public.tracking_statuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name_tj text NOT NULL,
  name_ru text NOT NULL,
  sort_order integer NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tracking_statuses_sort_order_key UNIQUE(sort_order) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE IF NOT EXISTS public.tracking_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  order_number text NOT NULL,
  status_id uuid NOT NULL REFERENCES public.tracking_statuses(id) ON DELETE RESTRICT,
  public_note text CHECK (public_note IS NULL OR char_length(public_note) <= 500),
  is_correction boolean NOT NULL DEFAULT false,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.track_rate_limits (
  key text NOT NULL,
  window_start timestamptz NOT NULL,
  failures integer NOT NULL DEFAULT 0,
  PRIMARY KEY(key,window_start)
);
ALTER TABLE public.tracking_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracking_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track_rate_limits ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS tracking_history_number_idx ON public.tracking_history(order_number);
CREATE INDEX IF NOT EXISTS tracking_history_order_idx ON public.tracking_history(order_id,created_at DESC,seq DESC);
CREATE INDEX IF NOT EXISTS track_rate_limits_time_idx ON public.track_rate_limits(window_start);

INSERT INTO public.tracking_statuses(code,name_tj,name_ru,sort_order,is_active,is_default) VALUES
 ('accepted','Заказ қабул шуд','Заказ принят',1,true,true),
 ('packed','Упаковка шуд','Упаковано',2,true,true),
 ('to_china_warehouse','Дар роҳ ба сӯи склады Чин','В пути на склад в Китае',3,true,true),
 ('at_china_warehouse','Ба склады Чин расид','Прибыл на склад в Китае',4,true,true),
 ('departed','Ба роҳ баромад','Отправлен',5,true,true),
 ('border_crossed','Дар граница — ба Тоҷикистон даромад','На границе — въехал в Таджикистан',6,true,true),
 ('in_isfara','Ба Исфара даромад','Прибыл в Исфару',7,true,true),
 ('ready_for_delivery','Омода ба таҳвил аст','Готов к выдаче',8,true,true),
 ('completed','Фармоиш супорида шуд','Заказ выдан',9,false,false)
ON CONFLICT (code) DO UPDATE SET
 name_tj=excluded.name_tj,name_ru=excluded.name_ru,sort_order=excluded.sort_order,
 is_default=excluded.is_default;

-- Preserve the legacy status of existing non-cancelled orders as their current known milestone.
INSERT INTO public.tracking_history(order_id,order_number,status_id,created_at)
SELECT o.id,o.order_number,s.id,o.updated_at
FROM public.orders o
JOIN public.tracking_statuses s ON s.code = CASE o.status::text
  WHEN 'new' THEN 'accepted'
  WHEN 'confirmed' THEN 'accepted'
  WHEN 'ordered_from_china' THEN 'to_china_warehouse'
  WHEN 'in_transit' THEN 'departed'
  WHEN 'arrived' THEN 'in_isfara'
  WHEN 'delivered' THEN 'completed'
  ELSE NULL END
WHERE o.status <> 'cancelled'
  AND NOT EXISTS (SELECT 1 FROM public.tracking_history h WHERE h.order_id=o.id);

-- Seed the new LUX-YYYY-NNNNN sequence without colliding with any pre-existing LUX numbers.
INSERT INTO public.order_number_counters(year,last_value)
SELECT extract(year FROM now())::integer,
       coalesce(max(substring(order_number FROM '^LUX-[0-9]{4}-([0-9]+)$')::integer),0)
FROM public.orders
WHERE order_number ~ '^LUX-[0-9]{4}-[0-9]+$'
ON CONFLICT(year) DO UPDATE
SET last_value=greatest(public.order_number_counters.last_value,excluded.last_value);

-- Backfill profile details for accounts that already exist.
UPDATE public.profiles p
SET full_name = coalesce(p.full_name, nullif(left(btrim(regexp_replace(coalesce(u.raw_user_meta_data->>'full_name',''),'[[:cntrl:]]','','g')),100),'')),
    phone = coalesce(p.phone, CASE
      WHEN u.email ~ '^[0-9]{12}@phone\\.luxchina\\.app$'
      THEN '+' || split_part(u.email,'@',1)
      ELSE NULL END)
FROM auth.users u
WHERE u.id=p.id;

CREATE OR REPLACE FUNCTION public.fill_profile_from_auth()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
-- luxchina-managed
declare
  v_phone text;
  v_name  text;
begin
  if new.email is not null
     and new.email ~ '^[0-9]{12}@phone\.luxchina\.app$' then
    v_phone := '+' || split_part(new.email, '@', 1);
    if v_phone !~ '^\+992[0-9]{9}$' then
      v_phone := null;
    end if;
  end if;

  v_name := nullif(
    left(
      btrim(
        regexp_replace(
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          '[[:cntrl:]]', '', 'g'
        )
      ),
      100
    ),
    ''
  );

  insert into public.profiles (id, full_name, phone)
  values (new.id, v_name, v_phone)
  on conflict (id) do update
    set full_name = coalesce(excluded.full_name, public.profiles.full_name),
        phone     = coalesce(excluded.phone, public.profiles.phone);

  return new;
end
$function$;
CREATE OR REPLACE FUNCTION public.protect_admin_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
-- luxchina-managed
begin
  if tg_op = 'DELETE' then
    if old.role = 'admin'
       and coalesce(current_setting('luxchina.allow_admin_change', true), '') <> 'yes' then
      raise exception 'admin_profile_protected';
    end if;
    return old;
  end if;

  if new.id is distinct from old.id then
    raise exception 'profile_id_immutable';
  end if;
  if new.role is distinct from old.role
     and (old.role = 'admin' or new.role = 'admin')
     and coalesce(current_setting('luxchina.allow_admin_change', true), '') <> 'yes' then
    raise exception 'admin_role_change_protected';
  end if;
  return new;
end
$function$;
CREATE OR REPLACE FUNCTION public.sync_order_delivery_pending()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  new.delivery_fee_pending := (new.delivery_fee is null);
  new.international_fee_pending := (new.international_shipping_fee is null);
  return new;
end
$function$;
CREATE OR REPLACE FUNCTION public.tracking_statuses_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
-- luxchina-managed
begin
  if tg_op = 'DELETE' then
    if old.is_default then
      raise exception 'default_status_protected';
    end if;
    return old;
  end if;
  if new.code is distinct from old.code then
    raise exception 'status_code_immutable';
  end if;
  if new.is_default is distinct from old.is_default then
    raise exception 'status_default_flag_immutable';
  end if;
  if old.code = 'accepted' and new.is_active = false then
    raise exception 'initial_status_must_stay_active';
  end if;
  return new;
end
$function$;
CREATE OR REPLACE FUNCTION public.effective_price(p products)
 RETURNS numeric
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  -- luxchina-managed
  select coalesce(p.discount_price, p.price)
$function$;
CREATE OR REPLACE FUNCTION public._order_result(p_order_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- luxchina-managed
  select jsonb_build_object(
    'order_number', o.order_number,
    'total', o.total,
    'international_shipping_fee', o.international_shipping_fee,
    'delivery_fee', o.delivery_fee,
    'international_fee_pending', o.international_fee_pending,
    'delivery_fee_pending', o.delivery_fee_pending,
    'international_fee_status', case when o.international_fee_pending then 'pending'
                                     when o.cargo_weight_is_actual then 'final'
                                     when o.cargo_weight_kg is not null then 'estimated'
                                     else 'none' end,
    'cargo_weight_kg', o.cargo_weight_kg,
    'cargo_rate_per_kg', o.cargo_rate_per_kg,
    'grand_total', case when o.international_fee_pending or o.delivery_fee_pending then null
                        else o.total + o.international_shipping_fee + o.delivery_fee end,
    'fees_final', not (o.international_fee_pending or o.delivery_fee_pending),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'name_tj', coalesce(p.name_tj, i.product_name),
               'name_ru', i.product_name,
               'size', i.size, 'color', i.color,
               'quantity', i.quantity, 'unit_price', i.unit_price) order by i.id)
      from public.order_items i
      left join public.products p on p.id = i.product_id
      where i.order_id = o.id), '[]'::jsonb))
  from public.orders o
  where o.id = p_order_id
$function$;
CREATE OR REPLACE FUNCTION public._track_payload(p_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
-- luxchina-managed
declare
  o      public.orders%rowtype;
  v_cur  int;
  v_code text;
begin
  select * into o from public.orders where id = p_order_id;
  if not found then
    return null;
  end if;

  select s.sort_order, s.code into v_cur, v_code
    from public.tracking_history h
    join public.tracking_statuses s on s.id = h.status_id
   where h.order_id = o.id
   order by h.created_at desc, h.seq desc
   limit 1;

  return jsonb_build_object(
    'order_number', o.order_number,
    'status', o.status,
    'created_at', o.created_at,
    'delivery_method', o.delivery_method,
    'total', o.total,
    'international_shipping_fee', o.international_shipping_fee,
    'delivery_fee', o.delivery_fee,
    'international_fee_pending', o.international_fee_pending,
    'delivery_fee_pending', o.delivery_fee_pending,
    'international_fee_status', case when o.international_fee_pending then 'pending'
                                     when o.cargo_weight_is_actual then 'final'
                                     when o.cargo_weight_kg is not null then 'estimated'
                                     else 'none' end,
    'cargo_weight_kg', o.cargo_weight_kg,
    'cargo_rate_per_kg', o.cargo_rate_per_kg,
    'grand_total', case when o.international_fee_pending or o.delivery_fee_pending then null
                        else o.total + o.international_shipping_fee + o.delivery_fee end,
    'fees_final', not (o.international_fee_pending or o.delivery_fee_pending),
    'tracking_current_code', v_code,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.product_name, 'size', i.size,
                'color', i.color, 'quantity', i.quantity, 'unit_price', i.unit_price) order by i.id), '[]'::jsonb)
              from public.order_items i where i.order_id = o.id),
    'steps', (select coalesce(jsonb_agg(jsonb_build_object('code', s.code, 'name_tj', s.name_tj, 'name_ru', s.name_ru,
                'sort_order', s.sort_order,
                'reached', (v_cur is not null and s.sort_order <= v_cur),
                'current', (v_cur is not null and s.sort_order = v_cur)) order by s.sort_order), '[]'::jsonb)
              from public.tracking_statuses s
              where s.is_active or (v_cur is not null and s.sort_order = v_cur)),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('code', s.code, 'name_tj', s.name_tj, 'name_ru', s.name_ru,
                'at', h.created_at, 'note', h.public_note, 'is_correction', h.is_correction) order by h.created_at, h.seq), '[]'::jsonb)
              from public.tracking_history h
              join public.tracking_statuses s on s.id = h.status_id
              where h.order_id = o.id)
  );
end
$function$;
CREATE OR REPLACE FUNCTION public.admin_set_delivery_fee(p_order_id uuid, p_fee numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
-- luxchina-managed
declare
  v_order  public.orders%rowtype;
  v_fee    numeric(12,2);
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  if p_fee is null or p_fee < 0 or p_fee >= 10000000 then
    raise exception 'invalid_fee';
  end if;
  v_fee := round(p_fee, 2);

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if v_order.status = 'cancelled' then raise exception 'order_cancelled'; end if;
  if v_order.delivery_method is distinct from 'address' then raise exception 'not_address_delivery'; end if;

  update public.orders
     set delivery_fee = v_fee,
         delivery_fee_pending = false
   where id = v_order.id;

  return jsonb_build_object('order_number', v_order.order_number, 'delivery_fee', v_fee, 'delivery_fee_pending', false);
end
$function$;
CREATE OR REPLACE FUNCTION public.admin_set_order_weight(p_order_id uuid, p_weight_kg numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
-- luxchina-managed
declare
  v_order     public.orders%rowtype;
  v_rate      numeric(12,2);
  v_fee_text  text;
  v_w         numeric(8,3);
  v_fee       numeric(12,2);
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  if p_weight_kg is null or p_weight_kg <= 0 or p_weight_kg >= 100000 then
    raise exception 'invalid_weight';
  end if;
  v_w := round(p_weight_kg, 3);
  if v_w <= 0 then
    raise exception 'invalid_weight';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if v_order.status = 'cancelled' then raise exception 'order_cancelled'; end if;

  v_rate := v_order.cargo_rate_per_kg;
  if v_rate is null then
    select value #>> '{}' into v_fee_text from public.website_settings where key = 'international_rate_per_kg';
    if v_fee_text ~ '^[0-9]{1,5}(\.[0-9]{1,2})?$' then
      v_rate := v_fee_text::numeric(12,2);
    end if;
  end if;
  if v_rate is null then raise exception 'rate_not_configured'; end if;

  v_fee := round(v_w * v_rate, 2);
  update public.orders
     set cargo_weight_kg = v_w,
         cargo_weight_is_actual = true,
         cargo_rate_per_kg = v_rate,
         international_shipping_fee = v_fee,
         international_fee_pending = false
   where id = v_order.id;

  return jsonb_build_object('order_number', v_order.order_number, 'cargo_weight_kg', v_w,
                            'cargo_rate_per_kg', v_rate, 'international_shipping_fee', v_fee,
                            'international_fee_status', 'final');
end
$function$;
CREATE OR REPLACE FUNCTION public.create_order_v2(p_customer jsonb, p_items jsonb, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
-- luxchina-managed
declare
  v_uid              uuid := auth.uid();
  v_name             text;
  v_phone            text;
  v_method           text;
  v_city             text;
  v_district         text;
  v_street           text;
  v_house            text;
  v_rphone           text;
  v_instr            text;
  v_comment          text;
  v_address          text;
  v_details          jsonb;
  v_fee_text         text;
  v_delivery         numeric(12,2) := 0;
  v_delivery_pending boolean := false;
  v_intl             numeric(12,2);
  v_intl_pending     boolean := true;
  v_rate             numeric(12,2);
  v_w                numeric(8,3);
  v_weight           numeric(12,3) := 0;
  v_weight_known     boolean := true;
  v_existing         uuid;
  v_order_id         uuid := gen_random_uuid();
  v_year             int  := extract(year from now())::int;
  v_seq              int;
  v_number           text;
  v_status_id        uuid;
  v_total            numeric(12,2) := 0;
  v_item             jsonb;
  v_ids              uuid[] := '{}';
  v_prod             public.products%rowtype;
  v_qty              int;
  v_size             text;
  v_color            text;
  v_price            numeric(10,2);
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_idempotency_key is null then raise exception 'idempotency_key_required'; end if;

  -- Повторный вызов с тем же ключом (двойной клик, повтор запроса) возвращает уже созданный заказ
  select id into v_existing from public.orders
   where user_id = v_uid and idempotency_key = p_idempotency_key;
  if found then
    return public._order_result(v_existing) || jsonb_build_object('replayed', true);
  end if;

  -- Проверка данных
  if p_customer is null or jsonb_typeof(p_customer) <> 'object' then raise exception 'invalid_customer'; end if;
  v_name     := btrim(coalesce(p_customer->>'name', ''));
  v_phone    := btrim(coalesce(p_customer->>'phone', ''));
  v_method   := btrim(coalesce(p_customer->>'delivery_method', ''));
  v_city     := btrim(coalesce(p_customer->>'city', ''));
  v_district := btrim(coalesce(p_customer->>'district', ''));
  v_street   := btrim(coalesce(p_customer->>'street', ''));
  v_house    := btrim(coalesce(p_customer->>'house', ''));
  v_rphone   := btrim(coalesce(p_customer->>'recipient_phone', ''));
  v_instr    := btrim(coalesce(p_customer->>'instructions', ''));
  v_comment  := btrim(coalesce(p_customer->>'comment', ''));

  if char_length(v_name) not between 2 and 100 then raise exception 'invalid_name'; end if;
  if v_phone !~ '^\+992[0-9]{9}$' then raise exception 'invalid_phone'; end if;
  if char_length(v_comment) > 500 then raise exception 'invalid_comment'; end if;
  if v_method not in ('pickup', 'address') then raise exception 'invalid_delivery_method'; end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'invalid_items';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object' then raise exception 'invalid_items'; end if;
    if coalesce(v_item->>'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'invalid_product';
    end if;
    if coalesce(v_item->>'quantity', '') !~ '^[0-9]{1,2}$' then raise exception 'invalid_quantity'; end if;
    v_ids := v_ids || (v_item->>'product_id')::uuid;
  end loop;

  -- Тариф карго (сомони за 1 кг) из настроек; не задан или некорректен -> стоимость «уточняется»
  select value #>> '{}' into v_fee_text from public.website_settings where key = 'international_rate_per_kg';
  if v_fee_text ~ '^[0-9]{1,5}(\.[0-9]{1,2})?$' then
    v_rate := v_fee_text::numeric(12,2);
  end if;

  if v_method = 'address' then
    if char_length(v_city) not between 1 and 100 then raise exception 'invalid_city'; end if;
    if char_length(v_district) not between 1 and 100 then raise exception 'invalid_district'; end if;
    if char_length(v_street) not between 1 and 150 then raise exception 'invalid_street'; end if;
    if char_length(v_house) not between 1 and 30 then raise exception 'invalid_house'; end if;
    if v_rphone !~ '^\+992[0-9]{9}$' then raise exception 'invalid_recipient_phone'; end if;
    if char_length(v_instr) > 300 then raise exception 'invalid_instructions'; end if;

    -- Доставка по адресу («последняя миля», Исфара): тариф из настроек delivery_fee_address; не задан -> 0 и «уточняется» (тариф не придуман)
    select value #>> '{}' into v_fee_text from public.website_settings where key = 'delivery_fee_address';
    if v_fee_text ~ '^[0-9]{1,7}(\.[0-9]{1,2})?$' then
      v_delivery := v_fee_text::numeric(12,2);
    else
      v_delivery := null;   -- тариф не задан: НЕ 0, а «уточняется»
      v_delivery_pending := true;
    end if;

    v_address := v_district || ', ' || v_street || ', ' || v_house;
    v_details := jsonb_build_object('district', v_district, 'street', v_street, 'house', v_house,
                                    'recipient_phone', v_rphone, 'instructions', v_instr);
  else
    v_city := '';
    v_address := 'Самовывоз';   -- старые колонки city/address обязательны; фактический способ хранится в delivery_method
    v_details := null;
    v_delivery := 0;
  end if;

  -- Блокируем все товары заказа в фиксированном порядке (id): параллельные заказы не уходят в взаимную блокировку
  perform 1 from public.products where id = any(v_ids) order by id for update;

  -- Номер LUX-YYYY-NNNNN (счётчик на каждый год; увеличивается атомарно)
  insert into public.order_number_counters (year, last_value) values (v_year, 1)
  on conflict (year) do update set last_value = public.order_number_counters.last_value + 1
  returning last_value into v_seq;
  v_number := 'LUX-' || v_year || '-' || lpad(v_seq::text, 5, '0');

  -- Заказ. Статус ENUM по умолчанию 'new', оплата 'pending', как у старых заказов. total временно 0.
  begin
    insert into public.orders (id, order_number, customer_name, phone, city, address, comment, total,
                               user_id, delivery_method, delivery_details,
                               delivery_fee, international_shipping_fee,
                               delivery_fee_pending, international_fee_pending, idempotency_key)
    values (v_order_id, v_number, v_name, v_phone, v_city, v_address, v_comment, 0,
            v_uid, v_method, v_details,
            v_delivery, v_intl,
            v_delivery_pending, v_intl_pending, p_idempotency_key);
  exception when unique_violation then
    -- Параллельный запрос с тем же ключом успел раньше (редкая гонка)
    select id into v_existing from public.orders
     where user_id = v_uid and idempotency_key = p_idempotency_key;
    if found then
      return public._order_result(v_existing) || jsonb_build_object('replayed', true);
    end if;
    raise;
  end;

  -- Позиции: цены только с сервера
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty   := (v_item->>'quantity')::int;
    v_size  := nullif(v_item->>'size', '');
    v_color := nullif(v_item->>'color', '');
    if v_qty not between 1 and 99 then raise exception 'invalid_quantity'; end if;

    select * into v_prod from public.products
     where id = (v_item->>'product_id')::uuid and is_published;
    if not found then raise exception 'product_unavailable'; end if;

    if cardinality(v_prod.sizes) > 0 and (v_size is null or v_size <> all(v_prod.sizes)) then
      raise exception 'invalid_size';
    end if;
    if cardinality(v_prod.colors) > 0 and (v_color is null or v_color <> all(v_prod.colors)) then
      raise exception 'invalid_color';
    end if;

    if v_prod.product_type = 'in_stock' then
      if v_prod.stock_quantity < v_qty then raise exception 'out_of_stock'; end if;
      update public.products set stock_quantity = stock_quantity - v_qty where id = v_prod.id;
    end if;

    -- Вес позиции для карго: у любой позиции нет веса -> вес заказа неизвестен
    select pw.weight_kg into v_w from public.product_weights pw where pw.product_id = v_prod.id;
    if v_w is null then
      v_weight_known := false;
    else
      v_weight := v_weight + v_w * v_qty;
    end if;

    v_price := public.effective_price(v_prod);
    insert into public.order_items (order_id, product_id, product_name, size, color, quantity, unit_price)
    values (v_order_id, v_prod.id, v_prod.name_ru, v_size, v_color, v_qty, v_price);
    v_total := v_total + v_price * v_qty;
  end loop;

  -- Карго = вес x тариф за 1 кг (если вес и тариф известны), иначе «уточняется»
  if v_weight_known and v_rate is not null then
    v_intl := round(v_weight * v_rate, 2);
    v_intl_pending := false;
  end if;

  update public.orders
     set total = v_total,
         international_shipping_fee = v_intl,
         international_fee_pending = v_intl_pending,
         cargo_weight_kg = case when v_weight_known then round(v_weight, 3) end,
         cargo_rate_per_kg = v_rate,
         cargo_weight_is_actual = false
   where id = v_order_id;

  -- Первая запись tracking
  select id into v_status_id from public.tracking_statuses where code = 'accepted' and is_active;
  if v_status_id is null then raise exception 'tracking_not_configured'; end if;
  insert into public.tracking_history (order_id, order_number, status_id, changed_by, is_correction)
  values (v_order_id, v_number, v_status_id, null, false);

  return public._order_result(v_order_id) || jsonb_build_object('replayed', false);
end
$function$;
CREATE OR REPLACE FUNCTION public.track_order_v2(p_order_number text, p_phone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
-- luxchina-managed
declare
  o          public.orders%rowtype;
  v_uid      uuid := auth.uid();
  v_digits   text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_number   text := upper(btrim(coalesce(p_order_number, '')));
  v_window   timestamptz := date_trunc('hour', now());
  v_key_p    text;
  v_key_o    text;
  v_fail_p   int;
  v_fail_o   int;
  v_limit    constant int := 10;
begin
  if char_length(v_number) not between 1 and 40 then
    return null;
  end if;

  -- 1) Вошедший владелец заказа: без лимитов и без телефона
  if v_uid is not null then
    select * into o from public.orders where order_number = v_number and user_id = v_uid;
    if found then
      return public._track_payload(o.id);
    end if;
  end if;

  -- 2) Гость (или чужой номер): нужен телефон; неудачные попытки считаются атомарно
  if char_length(v_digits) not between 7 and 20 then
    return null;
  end if;
  v_key_p := 'p:' || v_digits;
  v_key_o := 'o:' || v_number;

  insert into public.track_rate_limits (key, window_start, failures) values (v_key_p, v_window, 1)
  on conflict (key, window_start) do update set failures = public.track_rate_limits.failures + 1
  returning failures into v_fail_p;

  insert into public.track_rate_limits (key, window_start, failures) values (v_key_o, v_window, 1)
  on conflict (key, window_start) do update set failures = public.track_rate_limits.failures + 1
  returning failures into v_fail_o;

  if random() < 0.05 then
    delete from public.track_rate_limits where window_start < now() - interval '3 hours';
  end if;

  if v_fail_p > v_limit or v_fail_o > v_limit then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  select * into o from public.orders
   where order_number = v_number
     and regexp_replace(phone, '\D', '', 'g') = v_digits;

  if found then
    -- Успешный поиск не засчитывается как неудачная попытка
    update public.track_rate_limits
       set failures = greatest(failures - 1, 0)
     where window_start = v_window and key in (v_key_p, v_key_o);
    return public._track_payload(o.id);
  end if;

  return null;
end
$function$;

-- Keep existing profile role protections and fill phone/name on future registrations.
DROP TRIGGER IF EXISTS on_auth_user_profile_fill ON auth.users;
CREATE TRIGGER on_auth_user_profile_fill AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.fill_profile_from_auth();
DROP TRIGGER IF EXISTS profiles_protect_admin_upd ON public.profiles;
CREATE TRIGGER profiles_protect_admin_upd BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_admin_profile();
DROP TRIGGER IF EXISTS profiles_protect_admin_del ON public.profiles;
CREATE TRIGGER profiles_protect_admin_del BEFORE DELETE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_admin_profile();

DROP TRIGGER IF EXISTS orders_sync_delivery_pending ON public.orders;
CREATE TRIGGER orders_sync_delivery_pending
BEFORE INSERT OR UPDATE OF delivery_fee,international_shipping_fee ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.sync_order_delivery_pending();
DROP TRIGGER IF EXISTS product_weights_set_updated_at ON public.product_weights;
CREATE TRIGGER product_weights_set_updated_at BEFORE UPDATE ON public.product_weights
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS tracking_statuses_guard_trg ON public.tracking_statuses;
CREATE TRIGGER tracking_statuses_guard_trg BEFORE DELETE OR UPDATE ON public.tracking_statuses
FOR EACH ROW EXECUTE FUNCTION public.tracking_statuses_guard();
DROP TRIGGER IF EXISTS tracking_statuses_set_updated_at ON public.tracking_statuses;
CREATE TRIGGER tracking_statuses_set_updated_at BEFORE UPDATE ON public.tracking_statuses
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Customer reads are scoped to their own authenticated user id.
DROP POLICY IF EXISTS orders_customer_read ON public.orders;
CREATE POLICY orders_customer_read ON public.orders FOR SELECT TO authenticated
USING (user_id = auth.uid());
DROP POLICY IF EXISTS order_items_customer_read ON public.order_items;
CREATE POLICY order_items_customer_read ON public.order_items FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id=order_items.order_id AND o.user_id=auth.uid()));
DROP POLICY IF EXISTS tracking_history_read ON public.tracking_history;
CREATE POLICY tracking_history_read ON public.tracking_history FOR SELECT TO authenticated
USING (public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id=tracking_history.order_id AND o.user_id=auth.uid()));
DROP POLICY IF EXISTS tracking_statuses_read ON public.tracking_statuses;
CREATE POLICY tracking_statuses_read ON public.tracking_statuses FOR SELECT TO anon,authenticated USING (true);
DROP POLICY IF EXISTS tracking_statuses_admin ON public.tracking_statuses;
CREATE POLICY tracking_statuses_admin ON public.tracking_statuses FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS product_weights_read ON public.product_weights;
CREATE POLICY product_weights_read ON public.product_weights FOR SELECT TO anon,authenticated
USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id=product_weights.product_id));
DROP POLICY IF EXISTS product_weights_admin ON public.product_weights;
CREATE POLICY product_weights_admin ON public.product_weights FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS website_settings_read_public ON public.website_settings;
CREATE POLICY website_settings_read_public ON public.website_settings FOR SELECT TO anon,authenticated USING (is_public);
DROP POLICY IF EXISTS website_settings_admin ON public.website_settings;
CREATE POLICY website_settings_admin ON public.website_settings FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated
USING (id=auth.uid()) WITH CHECK (id=auth.uid());

-- Minimal Data API grants; RLS policies above provide row-level authorization.
GRANT SELECT ON public.tracking_statuses TO anon,authenticated;
GRANT INSERT,UPDATE,DELETE ON public.tracking_statuses TO authenticated;
GRANT SELECT ON public.tracking_history TO authenticated;
GRANT SELECT ON public.product_weights TO anon,authenticated;
GRANT INSERT,UPDATE,DELETE ON public.product_weights TO authenticated;
GRANT SELECT ON public.website_settings TO anon,authenticated;
GRANT INSERT,UPDATE,DELETE ON public.website_settings TO authenticated;
GRANT UPDATE ON public.profiles TO authenticated;

-- Internal helper and trigger functions are not public RPC endpoints.
REVOKE ALL ON FUNCTION public._order_result(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public._track_payload(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.effective_price(public.products) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.fill_profile_from_auth() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.protect_admin_profile() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.sync_order_delivery_pending() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.tracking_statuses_guard() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.admin_set_delivery_fee(uuid,numeric) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.admin_set_order_weight(uuid,numeric) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.create_order_v2(jsonb,jsonb,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.track_order_v2(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_delivery_fee(uuid,numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_order_weight(uuid,numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_v2(jsonb,jsonb,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.track_order_v2(text,text) TO anon,authenticated;

COMMIT;
