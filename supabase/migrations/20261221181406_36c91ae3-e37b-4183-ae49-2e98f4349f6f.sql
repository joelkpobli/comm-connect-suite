CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact text NOT NULL CHECK (char_length(contact) BETWEEN 3 AND 255),
  message text NOT NULL CHECK (char_length(message) BETWEEN 5 AND 2000),
  locale text NOT NULL DEFAULT 'fr' CHECK (locale IN ('fr','en')),
  page text CHECK (page IS NULL OR char_length(page) <= 200),
  transcript jsonb NOT NULL DEFAULT '[]'::jsonb,
  handled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read support tickets" ON public.support_tickets FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.assistant_usage (
  day date NOT NULL DEFAULT current_date,
  bucket text NOT NULL CHECK (char_length(bucket) BETWEEN 1 AND 100),
  used integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, bucket)
);
GRANT ALL ON public.assistant_usage TO service_role;
ALTER TABLE public.assistant_usage ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.assistant_take(p_bucket text, p_limit integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v integer;
BEGIN
  DELETE FROM public.assistant_usage WHERE day < current_date - 7;
  INSERT INTO public.assistant_usage (day, bucket, used) VALUES (current_date, p_bucket, 1)
  ON CONFLICT (day, bucket) DO UPDATE SET used = public.assistant_usage.used + 1
    WHERE public.assistant_usage.used < p_limit
  RETURNING used INTO v;
  RETURN v IS NOT NULL;
END $$;
REVOKE ALL ON FUNCTION public.assistant_take(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assistant_take(text, integer) TO service_role;