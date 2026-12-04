ALTER POLICY "Customers upload prescriptions" ON storage.objects TO authenticated WITH CHECK (bucket_id = 'prescriptions' AND owner_id = (select auth.uid()::text) AND (storage.foldername(name))[1] = (select auth.uid()::text));
CREATE OR REPLACE FUNCTION public.is_published_shop_image(_path text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.products WHERE is_active AND (image_path = _path OR try_on_image_path = _path)) OR EXISTS (SELECT 1 FROM public.site_settings WHERE id = 1 AND hero_image_path = _path)
$$;
REVOKE ALL ON FUNCTION public.is_published_shop_image(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_published_shop_image(text) TO anon, authenticated, service_role;
ALTER POLICY "Anyone views product images" ON storage.objects USING (bucket_id = 'product-images' AND public.is_published_shop_image(name));
CREATE POLICY "Admins view all product images" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'product-images' AND public.has_role((select auth.uid()), 'admin'));
CREATE OR REPLACE FUNCTION public.validate_order_prescription() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.prescription_path IS NOT NULL AND (NEW.user_id IS NULL OR split_part(NEW.prescription_path, '/', 1) <> NEW.user_id::text) THEN
  RAISE EXCEPTION 'Sign in and upload your own prescription before placing this order';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER orders_private_prescription BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.validate_order_prescription();