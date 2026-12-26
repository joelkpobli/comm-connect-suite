CREATE TABLE public.voice_trials (
  user_id uuid NOT NULL PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.voice_trials FROM anon, authenticated;
GRANT ALL ON public.voice_trials TO service_role;
ALTER TABLE public.voice_trials ENABLE ROW LEVEL SECURITY;