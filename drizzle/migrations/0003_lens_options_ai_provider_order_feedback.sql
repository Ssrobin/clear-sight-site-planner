CREATE TABLE public.lens_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price integer NOT NULL DEFAULT 0 CHECK (price >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.lens_options TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lens_options TO authenticated;
GRANT ALL ON public.lens_options TO service_role;
ALTER TABLE public.lens_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone sees active lens options" ON public.lens_options FOR SELECT TO anon, authenticated USING (is_active OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins insert lens options" ON public.lens_options FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins update lens options" ON public.lens_options FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete lens options" ON public.lens_options FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));
INSERT INTO public.lens_options (code, name, description, price, sort_order)
SELECT 'clear', 'Clear lenses', 'Anti-glare, UV protection', 0, 1
UNION ALL SELECT 'blue_cut', 'Blue cut lenses', 'Mobile / laptop screens', coalesce((select blue_cut_price from public.site_settings where id=1),1500), 2
UNION ALL SELECT 'photochromic', 'Photochromic lenses', 'Turns dark in sunlight', coalesce((select photochromic_price from public.site_settings where id=1),2500), 3;
COMMENT ON COLUMN public.site_settings.blue_cut_price IS 'DEPRECATED: replaced by lens_options';
COMMENT ON COLUMN public.site_settings.photochromic_price IS 'DEPRECATED: replaced by lens_options';

ALTER TABLE public.site_settings ADD COLUMN ai_provider text NOT NULL DEFAULT 'gemini' CHECK (ai_provider IN ('gemini','lovable','groq','openrouter'));

ALTER TABLE public.reviews ADD COLUMN order_id uuid UNIQUE REFERENCES public.orders(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.place_order(_customer_name text, _phone text, _email text, _address text, _city text, _items jsonb, _payment_method text, _transaction_ref text, _prescription_path text, _prescription_notes text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  _item jsonb; _product public.products%rowtype; _qty integer; _lens text; _lens_name text; _lens_price integer; _rp text; _lp text;
  _lines jsonb := '[]'::jsonb; _subtotal integer := 0; _fee integer; _order public.orders%rowtype;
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
  select delivery_fee into _fee from public.site_settings where id = 1;
  for _item in select * from jsonb_array_elements(_items) loop
    select * into _product from public.products where id = (_item->>'product_id')::uuid and is_active;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    _qty := greatest(1, least(10, coalesce((_item->>'quantity')::integer, 1)));
    _lens := coalesce(_item->>'lens_type', 'none');
    if _lens = 'none' then
      _lens_name := 'Frame only'; _lens_price := 0;
    else
      select name, price into _lens_name, _lens_price from public.lens_options where code = _lens and is_active;
      if not found then raise exception 'A lens option in your cart is no longer available'; end if;
    end if;
    _rp := left(coalesce(_item->>'right_power',''), 20); _lp := left(coalesce(_item->>'left_power',''), 20);
    _subtotal := _subtotal + (_product.price + _lens_price) * _qty;
    _lines := _lines || jsonb_build_object('product_id', _product.id, 'name', _product.name, 'price', _product.price + _lens_price,
      'quantity', _qty, 'lens_type', _lens, 'lens_name', _lens_name, 'lens_price', _lens_price, 'right_power', _rp, 'left_power', _lp);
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
    'has_review', exists (select 1 from public.reviews r where r.order_id = o.id),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i->>'name', 'quantity', i->'quantity', 'lens_type', i->>'lens_type', 'lens_name', i->>'lens_name')), '[]'::jsonb) from jsonb_array_elements(o.items) i))
  from public.orders o where o.tracking_code = upper(trim(_code)) limit 1;
$$;
GRANT EXECUTE ON FUNCTION public.track_order(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_order_review(_code text, _rating integer, _comment text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare _o public.orders%rowtype;
begin
  select * into _o from public.orders where tracking_code = upper(trim(_code));
  if not found then raise exception 'Order not found'; end if;
  if _o.status <> 'delivered' then raise exception 'You can leave feedback after your order is delivered'; end if;
  if exists (select 1 from public.reviews where order_id = _o.id) then raise exception 'Feedback for this order was already sent'; end if;
  if _rating is null or _rating < 1 or _rating > 5 then raise exception 'Please choose 1 to 5 stars'; end if;
  if length(trim(coalesce(_comment,''))) < 3 or length(_comment) > 1000 then raise exception 'Please write a short comment'; end if;
  insert into public.reviews (name, city, rating, comment, product_id, user_id, order_id)
  values (left(_o.customer_name, 80), left(_o.city, 60), _rating, trim(_comment), nullif(_o.items->0->>'product_id','')::uuid, _o.user_id, _o.id);
end; $$;
REVOKE EXECUTE ON FUNCTION public.submit_order_review(text, integer, text) FROM public;
GRANT EXECUTE ON FUNCTION public.submit_order_review(text, integer, text) TO anon, authenticated;