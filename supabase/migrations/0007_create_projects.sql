-- Migration 0007: Create public.projects table (schema & security only)

BEGIN;

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profile(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  problem_statement text NOT NULL,
  solution_summary text NOT NULL,
  impact_summary text NOT NULL,
  lessons_learned text NOT NULL,
  tech_stack text[] NOT NULL DEFAULT '{}',
  live_url text NULL,
  github_url text NULL,
  video_url text NULL,
  display_order int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_profile_order
  ON public.projects (profile_id, display_order);

-- Enable Row Level Security (with no public policies = deny by default)
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Explicitly revoke default table privileges from anon and authenticated roles
REVOKE ALL ON TABLE public.projects FROM anon, authenticated;

COMMIT;
