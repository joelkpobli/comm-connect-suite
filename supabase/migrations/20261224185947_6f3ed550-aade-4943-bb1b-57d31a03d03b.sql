CREATE TABLE public.marketing_email_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  campaign text NOT NULL,
  step text NOT NULL CHECK (step IN ('1h','24h','72h')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent')),
  provider_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, campaign, step)
);
GRANT ALL ON public.marketing_email_sends TO service_role;
ALTER TABLE public.marketing_email_sends ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.marketing_unsubscribes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.marketing_unsubscribes TO service_role;
ALTER TABLE public.marketing_unsubscribes ENABLE ROW LEVEL SECURITY;