CREATE TABLE public.member_feedback (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('rating', 'idea')),
  topic text NOT NULL CHECK (char_length(topic) BETWEEN 1 AND 40),
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  comment text CHECK (comment IS NULL OR char_length(comment) <= 1000),
  locale text NOT NULL DEFAULT 'fr' CHECK (locale IN ('fr', 'en')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT member_feedback_rating_matches_kind CHECK ((kind = 'rating') = (rating IS NOT NULL)),
  CONSTRAINT member_feedback_one_per_topic UNIQUE (user_id, kind, topic)
);
CREATE INDEX member_feedback_created_at_idx ON public.member_feedback (created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.member_feedback TO authenticated;
GRANT ALL ON public.member_feedback TO service_role;
ALTER TABLE public.member_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their own feedback" ON public.member_feedback FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Members add their own feedback" ON public.member_feedback FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members correct their own feedback" ON public.member_feedback FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);