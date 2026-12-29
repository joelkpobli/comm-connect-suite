ALTER POLICY motion_jobs_owner ON public.motion_transfer_jobs USING(user_id = (SELECT auth.uid()));
ALTER POLICY motion_files_read ON storage.objects USING(bucket_id = 'motion-transfer' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
ALTER POLICY motion_files_insert ON storage.objects WITH CHECK(bucket_id = 'motion-transfer' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
ALTER POLICY motion_files_delete ON storage.objects USING(bucket_id = 'motion-transfer' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);