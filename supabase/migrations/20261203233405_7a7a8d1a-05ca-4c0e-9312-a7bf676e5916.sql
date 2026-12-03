CREATE POLICY gpu_settings_server_only ON public.gpu_settings FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY gpu_workers_server_only ON public.gpu_workers FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY gpu_sessions_server_only ON public.gpu_sessions FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE TRIGGER gpu_settings_updated BEFORE UPDATE ON public.gpu_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
ALTER TABLE public.gpu_workers DROP CONSTRAINT gpu_workers_status_check;
ALTER TABLE public.gpu_workers ADD CONSTRAINT gpu_workers_status_check CHECK (status IN ('starting','ready','stopping','stopped','failed'));
ALTER TABLE public.gpu_workers ADD COLUMN shutdown_attempt_at timestamptz;
DROP INDEX public.gpu_workers_live_pod_idx;
CREATE UNIQUE INDEX gpu_workers_live_pod_idx ON public.gpu_workers (pod_id) WHERE status IN ('starting','ready','stopping') AND pod_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.gpu_reap() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cfg gpu_settings; v_out jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('weechat_gpu_pool'));
 SELECT * INTO cfg FROM gpu_settings LIMIT 1;
 PERFORM gpu_pool_sweep();
 UPDATE gpu_sessions s SET status='failed', ended_at=now(), end_reason='start_timeout'
 WHERE s.status IN ('assigned','queued') AND s.worker_id IN
 (SELECT id FROM gpu_workers WHERE status='starting' AND created_at < now()-interval '8 minutes');
 UPDATE gpu_workers w SET status='stopping', error=CASE WHEN w.status='starting' THEN 'start_timeout' ELSE w.error END
 WHERE w.status IN ('starting','ready')
 AND NOT EXISTS (SELECT 1 FROM gpu_sessions s WHERE s.worker_id=w.id AND s.status IN ('queued','assigned','active'))
 AND ((w.status='starting' AND w.created_at < now()-interval '8 minutes')
 OR (w.idle_since IS NOT NULL AND w.idle_since < now()-make_interval(secs=>cfg.idle_seconds)));
 WITH claimed AS (
 UPDATE gpu_workers SET shutdown_attempt_at=now() WHERE status='stopping'
 AND (shutdown_attempt_at IS NULL OR shutdown_attempt_at < now()-interval '60 seconds')
 RETURNING id,pod_id,managed)
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'pod_id',pod_id,'managed',managed)), '[]'::jsonb) INTO v_out FROM claimed;
 RETURN v_out;
END $$;
CREATE OR REPLACE FUNCTION public.gpu_worker_set(p_worker_id uuid, p_status text, p_pod_id text, p_url text, p_managed boolean, p_error text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('weechat_gpu_pool'));
 UPDATE gpu_workers SET status=coalesce(p_status,status), pod_id=coalesce(p_pod_id,pod_id), url=coalesce(p_url,url),
 managed=coalesce(p_managed,managed), error=coalesce(left(p_error,200),error),
 ready_at=CASE WHEN p_status='ready' THEN coalesce(ready_at,now()) ELSE ready_at END,
 stopped_at=CASE WHEN p_status IN ('stopped','failed') THEN now() ELSE stopped_at END
 WHERE id=p_worker_id AND (status IN ('starting','ready') OR (status='stopping' AND p_status IN ('stopped','failed')));
END $$;
-- This aggregate avoids a truncated 1000-row balance read; no credits are spent during admission.
CREATE OR REPLACE FUNCTION public.gpu_credit_balance(p_user_id uuid) RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT CASE WHEN EXISTS(SELECT 1 FROM balance_validity WHERE user_id=p_user_id AND credits_until < now())
 THEN 0 ELSE coalesce(sum(amount),0) END::bigint FROM credit_transactions WHERE user_id=p_user_id;
$$;
REVOKE EXECUTE ON FUNCTION public.gpu_credit_balance(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gpu_credit_balance(uuid) TO service_role;