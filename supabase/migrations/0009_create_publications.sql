-- Migration 0009: Create public.publications table (schema & security only)

BEGIN;

CREATE TABLE IF NOT EXISTS public.publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profile(id) ON DELETE CASCADE,
  title text NOT NULL,
  publisher text NOT NULL,
  venue text NOT NULL,
  conference_dates text NULL,
  conference_location text NULL,
  published_date date NULL,
  doi text NULL,
  ieee_document_id text NULL,
  publication_url text NULL,
  authors text[] NOT NULL DEFAULT '{}',
  author_order int NOT NULL DEFAULT 1,
  is_first_author boolean NOT NULL DEFAULT true,
  abstract text NOT NULL,
  display_order int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT publications_profile_title_doi_key
    UNIQUE (profile_id, title, doi)
);

CREATE INDEX IF NOT EXISTS idx_publications_profile_order
  ON public.publications (profile_id, display_order);

-- Enable Row Level Security (with no public policies = deny by default)
ALTER TABLE public.publications ENABLE ROW LEVEL SECURITY;

-- Explicitly revoke default table privileges from anon and authenticated roles
REVOKE ALL ON TABLE public.publications FROM anon, authenticated;

COMMIT;
