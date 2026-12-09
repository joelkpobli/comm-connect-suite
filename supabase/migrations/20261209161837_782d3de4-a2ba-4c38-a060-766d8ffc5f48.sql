CREATE TABLE public.voice_import_lock (
 id boolean PRIMARY KEY DEFAULT true CHECK(id),
 token uuid,
 expires_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.voice_import_lock TO service_role;
ALTER TABLE public.voice_import_lock ENABLE ROW LEVEL SECURITY;
CREATE POLICY voice_import_lock_server_only ON public.voice_import_lock FOR ALL TO service_role USING (true) WITH CHECK (true);
INSERT INTO public.voice_import_lock(id) VALUES(true);
CREATE OR REPLACE FUNCTION public.voice_import_acquire(p_token uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE voice_import_lock SET token=p_token, expires_at=now()+interval '90 seconds' WHERE id=true AND expires_at<now();
 RETURN FOUND;
END; $$;
CREATE OR REPLACE FUNCTION public.voice_import_release(p_token uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 UPDATE voice_import_lock SET token=NULL, expires_at=now() WHERE id=true AND token=p_token;
$$;
REVOKE ALL ON FUNCTION public.voice_import_acquire(uuid), public.voice_import_release(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.voice_import_acquire(uuid), public.voice_import_release(uuid) TO service_role;