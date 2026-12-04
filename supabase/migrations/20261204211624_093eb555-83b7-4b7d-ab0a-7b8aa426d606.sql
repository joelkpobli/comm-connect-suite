-- lovable-cron-fallback-reviewed: paid GPU server must be switched off when its last user vanishes without any event; job is armed only while a server is on and unschedules itself once none is left
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

ALTER TABLE public.gpu_settings ADD COLUMN sweep_token text NOT NULL
  DEFAULT encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex');

-- Token check stays inside the database; digests are compared so timing reveals nothing about the token.
CREATE OR REPLACE FUNCTION public.gpu_sweep_token_ok(p_token text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT sha256(convert_to(coalesce(p_token, ''), 'UTF8')) = sha256(convert_to(sweep_token, 'UTF8')) FROM gpu_settings LIMIT 1), false);
$$;

-- Servers the pool still tracks; pending = a worker row is waiting for the id of a server being created.
CREATE OR REPLACE FUNCTION public.gpu_live_pods() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'pods', coalesce(jsonb_agg(pod_id) FILTER (WHERE pod_id IS NOT NULL), '[]'::jsonb),
    'pending', coalesce(bool_or(pod_id IS NULL), false))
  FROM gpu_workers WHERE status IN ('starting','ready','stopping');
$$;

-- Scheduler tick, armed only while a server is on. Under the pool lock, so it cannot disarm itself
-- while a new worker is being admitted.
CREATE OR REPLACE FUNCTION public.gpu_sweep_tick() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_token text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('weechat_gpu_pool'));
  IF NOT EXISTS (SELECT 1 FROM gpu_workers WHERE status IN ('starting','ready','stopping')) THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'weechat-gpu-sweep';
    RETURN;
  END IF;
  SELECT sweep_token INTO v_token FROM gpu_settings LIMIT 1;
  PERFORM net.http_post(
    url := 'https://project--bb7dacc9-4318-4cf0-a3d2-21ed45c5ce4d.lovable.app/api/public/gpu-sweep',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_token),
    body := '{}'::jsonb, timeout_milliseconds := 25000);
END $$;

-- A new worker arms the sweep (same name, so it is never scheduled twice).
CREATE OR REPLACE FUNCTION public.gpu_arm_sweep() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM cron.schedule('weechat-gpu-sweep', '*/2 * * * *', 'SELECT public.gpu_sweep_tick()');
  RETURN NEW;
END $$;
CREATE TRIGGER gpu_workers_arm_sweep AFTER INSERT ON public.gpu_workers
  FOR EACH ROW EXECUTE FUNCTION public.gpu_arm_sweep();

REVOKE EXECUTE ON FUNCTION public.gpu_sweep_token_ok(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gpu_live_pods() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gpu_sweep_tick() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gpu_arm_sweep() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpu_sweep_token_ok(text), public.gpu_live_pods(), public.gpu_sweep_tick() TO service_role;