ALTER TABLE public.formats
  ADD COLUMN IF NOT EXISTS available boolean NOT NULL DEFAULT true;
