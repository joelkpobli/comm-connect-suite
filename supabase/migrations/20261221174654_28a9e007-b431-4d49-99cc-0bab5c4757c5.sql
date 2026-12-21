CREATE TABLE public.affiliates (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  full_name text NOT NULL,
  country text NOT NULL,
  whatsapp text NOT NULL,
  payout_method text NOT NULL,
  payout_account text NOT NULL,
  channels text NOT NULL,
  strategy text NOT NULL,
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.affiliates TO authenticated;
GRANT ALL ON public.affiliates TO service_role;
ALTER TABLE public.affiliates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own affiliate file read" ON public.affiliates FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX affiliates_status_idx ON public.affiliates (status);
CREATE TRIGGER affiliates_updated_at BEFORE UPDATE ON public.affiliates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.referrals (
  referred_user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  affiliate_user_id uuid NOT NULL REFERENCES public.affiliates(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (referred_user_id <> affiliate_user_id)
);
GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own referral read" ON public.referrals FOR SELECT TO authenticated USING (referred_user_id = (SELECT auth.uid()) OR affiliate_user_id = (SELECT auth.uid()));
CREATE INDEX referrals_affiliate_idx ON public.referrals (affiliate_user_id);

CREATE TABLE public.affiliate_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_user_id uuid NOT NULL REFERENCES public.profiles(id),
  referred_user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id),
  reference text NOT NULL UNIQUE,
  item_id text NOT NULL,
  base_xof integer NOT NULL CHECK (base_xof > 0),
  commission_xof integer NOT NULL CHECK (commission_xof >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.affiliate_commissions TO authenticated;
GRANT ALL ON public.affiliate_commissions TO service_role;
ALTER TABLE public.affiliate_commissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own commissions read" ON public.affiliate_commissions FOR SELECT TO authenticated USING (affiliate_user_id = (SELECT auth.uid()));
CREATE INDEX affiliate_commissions_affiliate_idx ON public.affiliate_commissions (affiliate_user_id);

CREATE TABLE public.affiliate_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_user_id uuid NOT NULL REFERENCES public.profiles(id),
  amount_xof integer NOT NULL CHECK (amount_xof > 0),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','paid','rejected')),
  method text NOT NULL,
  account text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz
);
GRANT SELECT ON public.affiliate_payouts TO authenticated;
GRANT ALL ON public.affiliate_payouts TO service_role;
ALTER TABLE public.affiliate_payouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own payouts read" ON public.affiliate_payouts FOR SELECT TO authenticated USING (affiliate_user_id = (SELECT auth.uid()));
CREATE INDEX affiliate_payouts_affiliate_idx ON public.affiliate_payouts (affiliate_user_id);
CREATE UNIQUE INDEX affiliate_payouts_one_open ON public.affiliate_payouts (affiliate_user_id) WHERE status = 'requested';