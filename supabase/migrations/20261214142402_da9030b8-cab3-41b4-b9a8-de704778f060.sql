CREATE TABLE public.stream_passes (
  user_id uuid PRIMARY KEY,
  replay_until timestamptz,
  live_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.stream_passes TO authenticated;
GRANT ALL ON public.stream_passes TO service_role;
ALTER TABLE public.stream_passes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "stream_pass_owner" ON public.stream_passes FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.stream_pass_grants (
  reference text PRIMARY KEY,
  user_id uuid NOT NULL,
  kind text NOT NULL,
  days integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.stream_pass_grants TO service_role;
ALTER TABLE public.stream_pass_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "stream_pass_grants_server_only" ON public.stream_pass_grants FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Adds days to one or both broadcast rights; the unique reference makes a repeated delivery a no-op.
CREATE OR REPLACE FUNCTION public.grant_stream_pass(p_user_id uuid, p_kind text, p_days integer, p_reference text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_span interval := make_interval(days => p_days);
BEGIN
  IF p_kind NOT IN ('replay', 'live', 'total') OR p_days IS NULL OR p_days <= 0 OR p_days > 3660 OR coalesce(p_reference, '') = '' THEN
    RAISE EXCEPTION 'invalid stream pass grant';
  END IF;
  INSERT INTO public.stream_pass_grants (reference, user_id, kind, days) VALUES (p_reference, p_user_id, p_kind, p_days)
  ON CONFLICT (reference) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.stream_passes (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.stream_passes SET
    replay_until = CASE WHEN p_kind IN ('replay', 'total') THEN greatest(coalesce(replay_until, now()), now()) + v_span ELSE replay_until END,
    live_until = CASE WHEN p_kind IN ('live', 'total') THEN greatest(coalesce(live_until, now()), now()) + v_span ELSE live_until END,
    updated_at = now()
  WHERE user_id = p_user_id;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.grant_stream_pass(uuid, text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_stream_pass(uuid, text, integer, text) TO service_role;

-- The caller's own rights, judged with the server clock so a changed PC clock cannot extend them.
CREATE OR REPLACE FUNCTION public.get_stream_pass()
RETURNS TABLE(replay_until timestamptz, live_until timestamptz, replay_active boolean, live_active boolean)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT p.replay_until, p.live_until, coalesce(p.replay_until > now(), false), coalesce(p.live_until > now(), false)
  FROM public.stream_passes p WHERE p.user_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.get_stream_pass() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_stream_pass() TO authenticated, service_role;

-- Accounts that already own the camera licence receive the same two months as new buyers.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM auth.users WHERE (raw_app_meta_data ->> 'camera_license') = 'true' LOOP
    PERFORM public.grant_stream_pass(r.id, 'total', 60, 'camera-stream:' || r.id);
  END LOOP;
END $$;