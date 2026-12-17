CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, ui_locale)
  VALUES (
    NEW.id,
    left(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), 80),
    CASE WHEN NEW.raw_user_meta_data->>'ui_locale' IN ('fr', 'en') THEN NEW.raw_user_meta_data->>'ui_locale' ELSE 'fr' END
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;