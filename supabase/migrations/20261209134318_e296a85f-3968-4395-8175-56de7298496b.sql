-- lovable-cron-fallback-reviewed: a paid live video session must be ended when its app vanishes or stops paying; job is armed only while a session is open and unschedules itself once none is left
CREATE TABLE public.vidu_lives (
  live_id text PRIMARY KEY,
  user_id uuid NOT NULL,
  session_id uuid NOT NULL,
  conn_id text NOT NULL,
  client_secret text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_paid_at timestamptz,
  paid_seconds integer NOT NULL DEFAULT 0,
  ended_at timestamptz,
  close_reason text,
  billed_seconds integer,
  settled_at timestamptz
);
CREATE INDEX vidu_lives_user_open_idx ON public.vidu_lives (user_id) WHERE settled_at IS NULL;
CREATE INDEX vidu_lives_open_idx ON public.vidu_lives (created_at) WHERE settled_at IS NULL;
GRANT ALL ON public.vidu_lives TO service_role;
ALTER TABLE public.vidu_lives ENABLE ROW LEVEL SECURITY;
CREATE POLICY vidu_lives_server_only ON public.vidu_lives FOR ALL TO service_role USING (true) WITH CHECK (true);

-- A paid block proves the call is alive (atomic increment).
CREATE OR REPLACE FUNCTION public.vidu_paid(p_user_id uuid, p_seconds integer) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE vidu_lives SET paid_seconds = paid_seconds + greatest(p_seconds, 0), last_paid_at = now()
  WHERE user_id = p_user_id AND ended_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.vidu_sweep_tick() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_token text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('weechat_vidu_lives'));
  IF NOT EXISTS (SELECT 1 FROM vidu_lives WHERE settled_at IS NULL) THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'weechat-vidu-sweep';
    RETURN;
  END IF;
  SELECT sweep_token INTO v_token FROM gpu_settings LIMIT 1;
  PERFORM net.http_post(
    url := 'https://project--bb7dacc9-4318-4cf0-a3d2-21ed45c5ce4d.lovable.app/api/public/live-sweep',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_token),
    body := '{}'::jsonb, timeout_milliseconds := 25000);
END $$;

CREATE OR REPLACE FUNCTION public.vidu_arm_sweep() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('weechat_vidu_lives'));
  PERFORM cron.schedule('weechat-vidu-sweep', '* * * * *', 'SELECT public.vidu_sweep_tick()');
  RETURN NEW;
END $$;
CREATE TRIGGER vidu_lives_arm_sweep AFTER INSERT ON public.vidu_lives
  FOR EACH ROW EXECUTE FUNCTION public.vidu_arm_sweep();

REVOKE EXECUTE ON FUNCTION public.vidu_paid(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vidu_sweep_tick() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.vidu_arm_sweep() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vidu_paid(uuid, integer), public.vidu_sweep_tick() TO service_role;