ALTER TABLE public.vidu_lives ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'visual';
ALTER TABLE public.vidu_lives DROP CONSTRAINT IF EXISTS vidu_lives_mode_check;
ALTER TABLE public.vidu_lives ADD CONSTRAINT vidu_lives_mode_check CHECK (mode IN ('visual', 'voice'));