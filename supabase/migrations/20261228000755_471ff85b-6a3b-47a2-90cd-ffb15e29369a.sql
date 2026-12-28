ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS whatsapp_number text,
  ADD COLUMN IF NOT EXISTS whatsapp_prompt_dismissed_at timestamptz;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_whatsapp_number_format
  CHECK (whatsapp_number IS NULL OR whatsapp_number ~ '^\+[1-9][0-9]{7,14}$');

GRANT UPDATE (whatsapp_number, whatsapp_prompt_dismissed_at) ON public.profiles TO authenticated;