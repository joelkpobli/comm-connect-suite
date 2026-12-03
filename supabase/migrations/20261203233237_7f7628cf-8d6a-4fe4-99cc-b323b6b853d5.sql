CREATE TABLE public.gpu_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  capacity_per_worker integer NOT NULL DEFAULT 2 CHECK (capacity_per_worker BETWEEN 1 AND 16),
  max_workers integer NOT NULL DEFAULT 2 CHECK (max_workers BETWEEN 1 AND 20),
  idle_seconds integer NOT NULL DEFAULT 180 CHECK (idle_seconds BETWEEN 30 AND 3600),
  on_demand_create boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.gpu_settings TO service_role;
ALTER TABLE public.gpu_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.gpu_settings DEFAULT VALUES;

CREATE TABLE public.gpu_workers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pod_id text,
  url text,
  status text NOT NULL DEFAULT 'starting' CHECK (status IN ('starting','ready','stopped','failed')),
  managed boolean NOT NULL DEFAULT false,
  capacity integer NOT NULL CHECK (capacity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  ready_at timestamptz,
  idle_since timestamptz,
  stopped_at timestamptz,
  error text
);
CREATE UNIQUE INDEX gpu_workers_live_pod_idx ON public.gpu_workers (pod_id) WHERE status IN ('starting','ready') AND pod_id IS NOT NULL;
CREATE INDEX gpu_workers_status_idx ON public.gpu_workers (status, created_at);
GRANT ALL ON public.gpu_workers TO service_role;
ALTER TABLE public.gpu_workers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.gpu_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  worker_id uuid REFERENCES public.gpu_workers(id),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','assigned','active','ended','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  assigned_at timestamptz,
  started_at timestamptz,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  end_reason text
);
CREATE INDEX gpu_sessions_worker_idx ON public.gpu_sessions (worker_id) WHERE status IN ('queued','assigned','active');
CREATE INDEX gpu_sessions_user_idx ON public.gpu_sessions (user_id) WHERE status IN ('queued','assigned','active');
CREATE INDEX gpu_sessions_open_idx ON public.gpu_sessions (status, created_at) WHERE status IN ('queued','assigned','active');
GRANT ALL ON public.gpu_sessions TO service_role;
ALTER TABLE public.gpu_sessions ENABLE ROW LEVEL SECURITY;

-- Closes abandoned sessions and refreshes the idle marker of each live worker. Caller holds the pool lock.
CREATE OR REPLACE FUNCTION public.gpu_pool_sweep() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE gpu_sessions SET status = 'ended', ended_at = now(), end_reason = 'stale'
   WHERE status IN ('queued','assigned','active') AND last_seen_at < now() - interval '75 seconds';
  UPDATE gpu_workers w SET idle_since = now()
   WHERE w.status IN ('starting','ready') AND w.idle_since IS NULL
     AND NOT EXISTS (SELECT 1 FROM gpu_sessions s WHERE s.worker_id = w.id AND s.status IN ('queued','assigned','active'));
  UPDATE gpu_workers w SET idle_since = NULL
   WHERE w.idle_since IS NOT NULL
     AND EXISTS (SELECT 1 FROM gpu_sessions s WHERE s.worker_id = w.id AND s.status IN ('queued','assigned','active'));
END $$;

-- Atomic admission: one pool lock, so simultaneous requests can never start the same worker twice.
CREATE OR REPLACE FUNCTION public.gpu_claim_session(p_user_id uuid, p_session_id uuid, p_fixed_pods integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  cfg gpu_settings; sess gpu_sessions; w gpu_workers;
  v_pos integer; v_free integer; v_live integer; v_max integer; v_failed integer; v_busy jsonb;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('weechat_gpu_pool'));
  SELECT * INTO cfg FROM gpu_settings LIMIT 1;
  PERFORM gpu_pool_sweep();
  UPDATE gpu_sessions SET status = 'ended', ended_at = now(), end_reason = 'replaced'
   WHERE user_id = p_user_id AND id <> p_session_id AND status IN ('queued','assigned','active');

  SELECT * INTO sess FROM gpu_sessions WHERE id = p_session_id;
  IF FOUND AND sess.user_id <> p_user_id THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF FOUND AND sess.status IN ('ended','failed') THEN
    RETURN jsonb_build_object('action', 'ended', 'reason', sess.end_reason);
  END IF;
  IF NOT FOUND THEN
    INSERT INTO gpu_sessions (id, user_id) VALUES (p_session_id, p_user_id) RETURNING * INTO sess;
  ELSE
    UPDATE gpu_sessions SET last_seen_at = now() WHERE id = p_session_id RETURNING * INTO sess;
  END IF;

  IF sess.worker_id IS NOT NULL THEN
    SELECT * INTO w FROM gpu_workers WHERE id = sess.worker_id;
    IF w.status IN ('starting','ready') THEN
      RETURN jsonb_build_object('action', 'assigned', 'worker_id', w.id, 'pod_id', w.pod_id, 'url', w.url,
        'worker_status', w.status, 'managed', w.managed, 'age_seconds', floor(extract(epoch FROM now() - w.created_at)));
    END IF;
    UPDATE gpu_sessions SET worker_id = NULL, status = 'queued', assigned_at = NULL WHERE id = p_session_id;
  END IF;

  SELECT count(*) INTO v_pos FROM gpu_sessions q
   WHERE q.status = 'queued' AND q.id <> p_session_id
     AND (q.created_at < sess.created_at OR (q.created_at = sess.created_at AND q.id < p_session_id));
  SELECT coalesce(sum(greatest(x.capacity - x.load, 0)), 0) INTO v_free FROM (
    SELECT lw.capacity, (SELECT count(*) FROM gpu_sessions s WHERE s.worker_id = lw.id AND s.status IN ('assigned','active')) AS load
      FROM gpu_workers lw WHERE lw.status IN ('starting','ready')) x;

  IF v_pos < v_free THEN
    SELECT lw.* INTO w FROM gpu_workers lw
     WHERE lw.status IN ('starting','ready')
       AND (SELECT count(*) FROM gpu_sessions s WHERE s.worker_id = lw.id AND s.status IN ('assigned','active')) < lw.capacity
     ORDER BY (lw.status = 'ready') DESC,
       (SELECT count(*) FROM gpu_sessions s WHERE s.worker_id = lw.id AND s.status IN ('assigned','active')) DESC, lw.created_at
     LIMIT 1;
    UPDATE gpu_sessions SET worker_id = w.id, status = 'assigned', assigned_at = now() WHERE id = p_session_id;
    UPDATE gpu_workers SET idle_since = NULL WHERE id = w.id;
    RETURN jsonb_build_object('action', 'assigned', 'worker_id', w.id, 'pod_id', w.pod_id, 'url', w.url,
      'worker_status', w.status, 'managed', w.managed, 'age_seconds', floor(extract(epoch FROM now() - w.created_at)));
  END IF;

  SELECT count(*) INTO v_live FROM gpu_workers WHERE status IN ('starting','ready');
  v_max := CASE WHEN cfg.on_demand_create THEN cfg.max_workers ELSE least(cfg.max_workers, greatest(p_fixed_pods, 0)) END;
  SELECT count(*) INTO v_failed FROM gpu_workers WHERE status = 'failed' AND created_at > now() - interval '15 minutes';

  IF v_pos = v_free AND v_live < v_max THEN
    IF v_failed >= 3 THEN
      RETURN jsonb_build_object('action', 'unavailable');
    END IF;
    SELECT coalesce(jsonb_agg(pod_id), '[]'::jsonb) INTO v_busy FROM gpu_workers WHERE status IN ('starting','ready') AND pod_id IS NOT NULL;
    INSERT INTO gpu_workers (capacity) VALUES (cfg.capacity_per_worker) RETURNING * INTO w;
    UPDATE gpu_sessions SET worker_id = w.id, status = 'assigned', assigned_at = now() WHERE id = p_session_id;
    RETURN jsonb_build_object('action', 'create', 'worker_id', w.id, 'on_demand', cfg.on_demand_create,
      'busy_pods', v_busy, 'idle_seconds', cfg.idle_seconds);
  END IF;

  RETURN jsonb_build_object('action', 'queued', 'position', v_pos - v_free + 1);
END $$;

-- Billing heartbeat: the session is alive and in use.
CREATE OR REPLACE FUNCTION public.gpu_heartbeat(p_user_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE gpu_sessions SET last_seen_at = now(), status = 'active', started_at = coalesce(started_at, now())
   WHERE user_id = p_user_id AND status IN ('assigned','active');
$$;

CREATE OR REPLACE FUNCTION public.gpu_end_session(p_user_id uuid, p_session_id uuid, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('weechat_gpu_pool'));
  UPDATE gpu_sessions SET status = 'ended', ended_at = now(), end_reason = left(coalesce(p_reason, 'client'), 40)
   WHERE user_id = p_user_id AND status IN ('queued','assigned','active') AND (p_session_id IS NULL OR id = p_session_id);
  PERFORM gpu_pool_sweep();
END $$;

CREATE OR REPLACE FUNCTION public.gpu_worker_set(p_worker_id uuid, p_status text, p_pod_id text, p_url text, p_managed boolean, p_error text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('weechat_gpu_pool'));
  UPDATE gpu_workers SET
    status = coalesce(p_status, status),
    pod_id = coalesce(p_pod_id, pod_id),
    url = coalesce(p_url, url),
    managed = coalesce(p_managed, managed),
    error = coalesce(left(p_error, 200), error),
    ready_at = CASE WHEN p_status = 'ready' THEN coalesce(ready_at, now()) ELSE ready_at END,
    stopped_at = CASE WHEN p_status IN ('stopped','failed') THEN now() ELSE stopped_at END
   WHERE id = p_worker_id AND status IN ('starting','ready');
END $$;

-- Retires workers under the pool lock: idle past the delay, or never ready after 8 minutes.
-- A worker with any open session is never returned.
CREATE OR REPLACE FUNCTION public.gpu_reap() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cfg gpu_settings; v_out jsonb;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('weechat_gpu_pool'));
  SELECT * INTO cfg FROM gpu_settings LIMIT 1;
  PERFORM gpu_pool_sweep();
  WITH timed_out AS (
    UPDATE gpu_workers SET status = 'failed', stopped_at = now(), error = 'start_timeout'
     WHERE status = 'starting' AND created_at < now() - interval '8 minutes'
    RETURNING id, pod_id, managed, 'start_timeout'::text AS reason
  ), idle AS (
    UPDATE gpu_workers w SET status = 'stopped', stopped_at = now()
     WHERE w.status IN ('starting','ready') AND w.created_at >= now() - interval '8 minutes' IS NOT FALSE
       AND w.idle_since IS NOT NULL AND w.idle_since < now() - make_interval(secs => cfg.idle_seconds)
       AND NOT EXISTS (SELECT 1 FROM gpu_sessions s WHERE s.worker_id = w.id AND s.status IN ('queued','assigned','active'))
       AND w.id NOT IN (SELECT id FROM timed_out)
    RETURNING w.id, w.pod_id, w.managed, 'idle'::text AS reason
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'pod_id', pod_id, 'managed', managed, 'reason', reason)), '[]'::jsonb)
    INTO v_out FROM (SELECT * FROM timed_out UNION ALL SELECT * FROM idle) r;
  RETURN v_out;
END $$;

REVOKE EXECUTE ON FUNCTION public.gpu_pool_sweep() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gpu_claim_session(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gpu_heartbeat(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gpu_end_session(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gpu_worker_set(uuid, text, text, text, boolean, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gpu_reap() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpu_pool_sweep(), public.gpu_claim_session(uuid, uuid, integer), public.gpu_heartbeat(uuid),
  public.gpu_end_session(uuid, uuid, text), public.gpu_worker_set(uuid, text, text, text, boolean, text), public.gpu_reap() TO service_role;