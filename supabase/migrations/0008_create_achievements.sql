-- Migration 0008: Create public.achievements table (schema & security only)

BEGIN;

CREATE TABLE IF NOT EXISTS public.achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profile(id) ON DELETE CASCADE,
  title text NOT NULL,
  organizer text NULL,
  summary text NOT NULL,
  achieved_date date NULL,
  proof_url text NULL,
  display_order int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT achievements_profile_title_organizer_key
    UNIQUE (profile_id, title, organizer)
);

CREATE INDEX IF NOT EXISTS idx_achievements_profile_order
  ON public.achievements (profile_id, display_order);

-- Enable Row Level Security (with no public policies = deny by default)
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;

-- Explicitly revoke default table privileges from anon and authenticated roles
REVOKE ALL ON TABLE public.achievements FROM anon, authenticated;

COMMIT;
