CREATE TABLE public.motion_transfer_jobs (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 mode text NOT NULL CHECK(mode IN ('animation','standard','realistic','complex')),
 seconds integer NOT NULL CHECK(seconds BETWEEN 1 AND 60), people integer NOT NULL CHECK(people BETWEEN 1 AND 10),
 cost integer NOT NULL CHECK(cost > 0), input jsonb NOT NULL,
 state text NOT NULL DEFAULT 'created' CHECK(state IN ('created','submitting','pending','completed','failed','uncertain')),
 provider_id text, result_url text, failure text, refunded boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX motion_transfer_jobs_user_idx ON public.motion_transfer_jobs(user_id, created_at DESC);
CREATE INDEX motion_transfer_jobs_pending_idx ON public.motion_transfer_jobs(updated_at) WHERE state IN ('pending','submitting','failed','uncertain');
GRANT SELECT ON public.motion_transfer_jobs TO authenticated;
GRANT ALL ON public.motion_transfer_jobs TO service_role;
ALTER TABLE public.motion_transfer_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY motion_jobs_owner ON public.motion_transfer_jobs FOR SELECT TO authenticated USING(user_id = auth.uid());
CREATE FUNCTION public.motion_job_timestamp() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE TRIGGER motion_job_timestamp BEFORE UPDATE ON public.motion_transfer_jobs FOR EACH ROW EXECUTE FUNCTION public.motion_job_timestamp();
CREATE POLICY motion_files_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id = 'motion-transfer' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY motion_files_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id = 'motion-transfer' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY motion_files_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id = 'motion-transfer' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE FUNCTION public.motion_charge(p_id uuid, p_user_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j motion_transfer_jobs;
BEGIN
 SELECT * INTO j FROM motion_transfer_jobs WHERE id = p_id AND user_id = p_user_id FOR UPDATE;
 IF NOT FOUND OR j.state <> 'created' THEN RETURN false; END IF;
 PERFORM post_credit_operation(j.user_id, -j.cost::bigint, 'usage', 'Motion Transfer', 'motion:' || j.id::text);
 UPDATE motion_transfer_jobs SET state = 'submitting' WHERE id = j.id;
 RETURN true;
END $$;
CREATE FUNCTION public.motion_refund(p_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j motion_transfer_jobs;
BEGIN
 SELECT * INTO j FROM motion_transfer_jobs WHERE id = p_id FOR UPDATE;
 IF NOT FOUND OR j.state <> 'failed' THEN RETURN false; END IF;
 IF j.refunded THEN RETURN true; END IF;
 IF EXISTS (SELECT 1 FROM credit_transactions WHERE reference = 'motion:' || j.id::text AND user_id = j.user_id) THEN
 PERFORM post_credit_operation(j.user_id, j.cost::bigint, 'refund', 'Remboursement — Motion Transfer', 'motion:refund:' || j.id::text);
 END IF;
 UPDATE motion_transfer_jobs SET refunded = true WHERE id = j.id;
 RETURN true;
END $$;
CREATE FUNCTION public.motion_sweep_tick() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_token text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM motion_transfer_jobs WHERE state IN ('pending','submitting') OR (state = 'failed' AND NOT refunded)) THEN
 PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'weechat-motion-sweep'; RETURN;
 END IF;
 SELECT sweep_token INTO v_token FROM gpu_settings LIMIT 1;
 PERFORM net.http_post(url := 'https://www.weechat.online/api/public/motion-sweep', headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_token), body := '{}'::jsonb, timeout_milliseconds := 25000);
END $$;
CREATE FUNCTION public.motion_arm_sweep() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('weechat_motion_jobs'));
 PERFORM cron.schedule('weechat-motion-sweep', '0 * * * *', 'SELECT public.motion_sweep_tick()');
 RETURN NEW;
END $$;
CREATE TRIGGER motion_arm_sweep AFTER INSERT ON public.motion_transfer_jobs FOR EACH ROW EXECUTE FUNCTION public.motion_arm_sweep();
REVOKE ALL ON FUNCTION public.motion_charge(uuid,uuid), public.motion_refund(uuid), public.motion_sweep_tick(), public.motion_arm_sweep() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.motion_charge(uuid,uuid), public.motion_refund(uuid), public.motion_sweep_tick() TO service_role;