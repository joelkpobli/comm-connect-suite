ALTER TABLE public.vidu_lives ADD COLUMN IF NOT EXISTS caption_session text;

CREATE TABLE public.user_voices (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  voice_id text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready')),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_voices_last_used_idx ON public.user_voices (last_used_at);
GRANT ALL ON public.user_voices TO service_role;
ALTER TABLE public.user_voices ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_voices_server_only ON public.user_voices FOR ALL TO service_role USING (true) WITH CHECK (true);