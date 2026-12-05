CREATE TABLE public.ai_internal_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  access_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ai_internal_config ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.ai_internal_config TO service_role;
COMMENT ON TABLE public.ai_internal_config IS 'Internal hash used by server-only RPC calls; no direct browser grants.';

CREATE OR REPLACE FUNCTION public.owner_ai_credential_status()
RETURNS TABLE(provider text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
  SELECT c.provider FROM public.ai_provider_credentials c
  WHERE public.has_role(auth.uid(), 'admin');
$$;
REVOKE EXECUTE ON FUNCTION public.owner_ai_credential_status() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.owner_ai_credential_status() TO authenticated;

CREATE OR REPLACE FUNCTION public.save_ai_credential(_provider text, _encrypted_key text, _access_secret text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
begin
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF _provider NOT IN ('gemini','groq','openrouter') THEN RAISE EXCEPTION 'Invalid provider'; END IF;
  IF length(coalesce(_access_secret,'')) < 32 THEN RAISE EXCEPTION 'Secure key storage is not configured'; END IF;
  IF length(coalesce(_encrypted_key,'')) < 20 OR length(_encrypted_key) > 12000 THEN RAISE EXCEPTION 'Invalid encrypted credential'; END IF;
  INSERT INTO public.ai_internal_config (id, access_hash, updated_at)
  VALUES (1, encode(extensions.digest(_access_secret, 'sha256'), 'hex'), now())
  ON CONFLICT (id) DO UPDATE SET access_hash = excluded.access_hash, updated_at = now();
  INSERT INTO public.ai_provider_credentials (provider, encrypted_key, updated_at)
  VALUES (_provider, _encrypted_key, now())
  ON CONFLICT (provider) DO UPDATE SET encrypted_key = excluded.encrypted_key, updated_at = now();
end;
$$;
REVOKE EXECUTE ON FUNCTION public.save_ai_credential(text,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_ai_credential(text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.read_ai_credential(_provider text, _access_secret text)
RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
declare _key text;
begin
  IF length(coalesce(_access_secret,'')) < 32 OR NOT EXISTS (
    SELECT 1 FROM public.ai_internal_config c
    WHERE c.id = 1 AND c.access_hash = encode(extensions.digest(_access_secret, 'sha256'), 'hex')
  ) THEN RETURN NULL; END IF;
  SELECT encrypted_key INTO _key FROM public.ai_provider_credentials WHERE provider = _provider;
  RETURN _key;
end;
$$;
REVOKE EXECUTE ON FUNCTION public.read_ai_credential(text,text) FROM public;
GRANT EXECUTE ON FUNCTION public.read_ai_credential(text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.remove_ai_credential(_provider text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  DELETE FROM public.ai_provider_credentials WHERE provider = _provider;
end;
$$;
REVOKE EXECUTE ON FUNCTION public.remove_ai_credential(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.remove_ai_credential(text) TO authenticated;

CREATE TABLE public.order_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('whatsapp','email')),
  status text NOT NULL DEFAULT 'claimed' CHECK (status IN ('claimed','sent','failed')),
  attempts integer NOT NULL DEFAULT 1,
  last_error text,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, channel)
);
GRANT SELECT ON public.order_notifications TO authenticated;
GRANT ALL ON public.order_notifications TO service_role;
ALTER TABLE public.order_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read notification status" ON public.order_notifications FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.claim_order_notification(_order_id uuid, _tracking_code text, _channel text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare _order public.orders%rowtype; _notification_id uuid;
begin
  IF _channel NOT IN ('whatsapp','email') THEN RAISE EXCEPTION 'Invalid notification channel'; END IF;
  SELECT * INTO _order FROM public.orders WHERE id = _order_id AND tracking_code = upper(trim(_tracking_code));
  IF NOT found THEN RETURN NULL; END IF;
  INSERT INTO public.order_notifications (order_id, channel)
  VALUES (_order_id, _channel)
  ON CONFLICT (order_id, channel) DO NOTHING
  RETURNING id INTO _notification_id;
  IF _notification_id IS NULL THEN
    UPDATE public.order_notifications
    SET status = 'claimed', attempts = attempts + 1, claimed_at = now(), last_error = NULL
    WHERE order_id = _order_id AND channel = _channel AND status = 'failed' AND attempts < 5 AND claimed_at < now() - interval '1 minute'
    RETURNING id INTO _notification_id;
  END IF;
  IF _notification_id IS NULL THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'order_id', _order.id, 'order_number', _order.order_number, 'tracking_code', _order.tracking_code,
    'customer_name', _order.customer_name, 'phone', _order.phone, 'email', _order.email,
    'total', _order.total, 'payment_method', _order.payment_method, 'items', _order.items
  );
end;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_order_notification(uuid,text,text) FROM public;
GRANT EXECUTE ON FUNCTION public.claim_order_notification(uuid,text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.complete_order_notification(_order_id uuid, _tracking_code text, _channel text, _success boolean, _error text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  IF NOT EXISTS (SELECT 1 FROM public.orders WHERE id = _order_id AND tracking_code = upper(trim(_tracking_code))) THEN
    RAISE EXCEPTION 'Order not found';
  END IF;
  UPDATE public.order_notifications
  SET status = CASE WHEN _success THEN 'sent' ELSE 'failed' END,
      sent_at = CASE WHEN _success THEN now() ELSE NULL END,
      last_error = CASE WHEN _success THEN NULL ELSE left(coalesce(_error,'Unknown provider error'), 500) END
  WHERE order_id = _order_id AND channel = _channel;
end;
$$;
REVOKE EXECUTE ON FUNCTION public.complete_order_notification(uuid,text,text,boolean,text) FROM public;
GRANT EXECUTE ON FUNCTION public.complete_order_notification(uuid,text,text,boolean,text) TO anon, authenticated;