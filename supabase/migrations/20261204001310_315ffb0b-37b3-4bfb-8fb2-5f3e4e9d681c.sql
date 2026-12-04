CREATE OR REPLACE FUNCTION public.gpu_heartbeat(p_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE gpu_sessions SET last_seen_at = now(), status = 'active', started_at = coalesce(started_at, now())
   WHERE user_id = p_user_id AND status IN ('assigned','active');
  UPDATE gpu_workers w SET status = 'ready', ready_at = coalesce(w.ready_at, now()), idle_since = NULL
   WHERE w.status = 'starting'
     AND EXISTS (SELECT 1 FROM gpu_sessions s WHERE s.worker_id = w.id AND s.user_id = p_user_id AND s.status = 'active');
END $$;
REVOKE EXECUTE ON FUNCTION public.gpu_heartbeat(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpu_heartbeat(uuid) TO service_role;