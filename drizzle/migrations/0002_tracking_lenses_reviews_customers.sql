ALTER TABLE public.site_settings ADD COLUMN blue_cut_price integer NOT NULL DEFAULT 1500, ADD COLUMN photochromic_price integer NOT NULL DEFAULT 2500;

ALTER TABLE public.orders ADD COLUMN tracking_code text NOT NULL DEFAULT ('OPT-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  ADD COLUMN user_id uuid,
  ADD COLUMN status_updated_at timestamptz NOT NULL DEFAULT now();
CREATE UNIQUE INDEX orders_tracking_code_key ON public.orders(tracking_code);
CREATE INDEX orders_user_id_idx ON public.orders(user_id);

CREATE POLICY "Customers read own orders" ON public.orders FOR SELECT TO authenticated USING (user_id IS NOT NULL AND user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.touch_order_status() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
begin
  if new.status is distinct from old.status then new.status_updated_at := now(); end if;
  return new;
end; $$;
CREATE TRIGGER orders_status_touch BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.touch_order_status();

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  city text,
  rating integer NOT NULL,
  comment text NOT NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  user_id uuid,
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone sees approved reviews" ON public.reviews FOR SELECT TO anon, authenticated USING (is_approved OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Anyone writes a review" ON public.reviews FOR INSERT TO anon, authenticated WITH CHECK (
  is_approved = false AND rating BETWEEN 1 AND 5 AND length(name) BETWEEN 1 AND 80 AND length(comment) BETWEEN 3 AND 1000
  AND length(coalesce(city,'')) <= 60 AND (user_id IS NULL OR user_id = auth.uid()));
CREATE POLICY "Admins update reviews" ON public.reviews FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete reviews" ON public.reviews FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.place_order(_customer_name text, _phone text, _email text, _address text, _city text, _items jsonb, _payment_method text, _transaction_ref text, _prescription_path text, _prescription_notes text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  _item jsonb; _product public.products%rowtype; _qty integer; _lens text; _lens_price integer; _rp text; _lp text;
  _lines jsonb := '[]'::jsonb; _subtotal integer := 0; _fee integer; _bc integer; _pc integer; _order public.orders%rowtype;
begin
  if coalesce(trim(_customer_name), '') = '' or coalesce(trim(_phone), '') = '' or coalesce(trim(_address), '') = '' or coalesce(trim(_city), '') = '' then
    raise exception 'Please fill in name, phone, address and city';
  end if;
  if length(_customer_name) > 120 or length(_phone) > 30 or length(_address) > 500 or length(_city) > 80
     or length(coalesce(_prescription_notes,'')) > 1000 or length(coalesce(_transaction_ref,'')) > 60 then
    raise exception 'Some details are too long';
  end if;
  if _payment_method not in ('cod', 'jazzcash', 'easypaisa') then raise exception 'Invalid payment method'; end if;
  if _payment_method in ('jazzcash', 'easypaisa') and coalesce(trim(_transaction_ref), '') = '' then
    raise exception 'Please enter the transaction ID from your payment';
  end if;
  if jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 or jsonb_array_length(_items) > 30 then
    raise exception 'Your cart is empty';
  end if;
  select delivery_fee, blue_cut_price, photochromic_price into _fee, _bc, _pc from public.site_settings where id = 1;
  for _item in select * from jsonb_array_elements(_items) loop
    select * into _product from public.products where id = (_item->>'product_id')::uuid and is_active;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    _qty := greatest(1, least(10, coalesce((_item->>'quantity')::integer, 1)));
    _lens := coalesce(_item->>'lens_type', 'none');
    if _lens not in ('none','clear','blue_cut','photochromic') then raise exception 'Invalid lens option'; end if;
    _lens_price := case _lens when 'blue_cut' then coalesce(_bc,0) when 'photochromic' then coalesce(_pc,0) else 0 end;
    _rp := left(coalesce(_item->>'right_power',''), 20); _lp := left(coalesce(_item->>'left_power',''), 20);
    _subtotal := _subtotal + (_product.price + _lens_price) * _qty;
    _lines := _lines || jsonb_build_object('product_id', _product.id, 'name', _product.name, 'price', _product.price + _lens_price,
      'quantity', _qty, 'lens_type', _lens, 'lens_price', _lens_price, 'right_power', _rp, 'left_power', _lp);
  end loop;
  _fee := coalesce(_fee, 0);
  insert into public.orders (customer_name, phone, email, address, city, items, subtotal, delivery_fee, total, payment_method, transaction_ref, prescription_path, prescription_notes, user_id)
  values (trim(_customer_name), trim(_phone), nullif(trim(coalesce(_email,'')), ''), trim(_address), trim(_city), _lines, _subtotal, _fee, _subtotal + _fee, _payment_method,
          case when _payment_method = 'cod' then null else trim(_transaction_ref) end,
          nullif(_prescription_path, ''), nullif(trim(coalesce(_prescription_notes,'')), ''), auth.uid())
  returning * into _order;
  return jsonb_build_object('id', _order.id, 'order_number', _order.order_number, 'total', _order.total, 'tracking_code', _order.tracking_code);
end; $$;

CREATE OR REPLACE FUNCTION public.track_order(_code text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select jsonb_build_object('order_number', o.order_number, 'tracking_code', o.tracking_code, 'status', o.status,
    'payment_status', o.payment_status, 'payment_method', o.payment_method, 'total', o.total, 'city', o.city,
    'created_at', o.created_at, 'status_updated_at', o.status_updated_at,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i->>'name', 'quantity', i->'quantity', 'lens_type', i->>'lens_type')), '[]'::jsonb) from jsonb_array_elements(o.items) i))
  from public.orders o where o.tracking_code = upper(trim(_code)) limit 1;
$$;
GRANT EXECUTE ON FUNCTION public.track_order(text) TO anon, authenticated;