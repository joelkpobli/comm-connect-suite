ALTER TABLE public.motion_transfer_jobs ADD COLUMN alpha_url text;
REVOKE ALL ON public.motion_transfer_jobs FROM anon, authenticated;
GRANT SELECT ON public.motion_transfer_jobs TO authenticated;
GRANT ALL ON public.motion_transfer_jobs TO service_role;