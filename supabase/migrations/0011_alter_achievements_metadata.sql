-- Migration 0011: Extend public.achievements with media/marker/sort metadata and ensure public achievements Storage bucket

BEGIN;

ALTER TABLE public.achievements
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS linkedin_url text,
  ADD COLUMN IF NOT EXISTS marker_type text NOT NULL DEFAULT 'participant',
  ADD COLUMN IF NOT EXISTS marker_label text NOT NULL DEFAULT 'Participant',
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 99,
  ADD COLUMN IF NOT EXISTS summary text,
  ADD COLUMN IF NOT EXISTS highlights jsonb NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO storage.buckets (id, name, public)
VALUES ('achievements', 'achievements', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'achievements_public_read'
  ) THEN
    CREATE POLICY achievements_public_read
      ON storage.objects
      FOR SELECT
      TO public
      USING (bucket_id = 'achievements');
  END IF;
END $$;

COMMIT;
