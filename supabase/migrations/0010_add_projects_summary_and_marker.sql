-- Migration 0010: Add summary and marker_label columns to public.projects

BEGIN;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS summary text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS marker_label text NULL;

COMMIT;
