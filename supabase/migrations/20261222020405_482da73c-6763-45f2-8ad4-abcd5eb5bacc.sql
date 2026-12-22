CREATE TABLE public.payment_checkouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  session_id text NOT NULL,
  user_id uuid NOT NULL,
  item_id text NOT NULL,
  amount_xof integer NOT NULL CHECK (amount_xof >= 0),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','paid','cancelled','failed')),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, session_id)
);
CREATE INDEX payment_checkouts_user_idx ON public.payment_checkouts (user_id, created_at DESC);
CREATE INDEX payment_checkouts_created_idx ON public.payment_checkouts (created_at DESC);
GRANT SELECT ON public.payment_checkouts TO authenticated;
GRANT ALL ON public.payment_checkouts TO service_role;
ALTER TABLE public.payment_checkouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read payment checkouts" ON public.payment_checkouts FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));