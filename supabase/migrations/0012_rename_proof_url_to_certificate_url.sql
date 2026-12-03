-- Rename proof_url to certificate_url on public.achievements to hold external certificate links (e.g., Google Drive)

BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'achievements'
      AND column_name = 'proof_url'
  ) THEN
    ALTER TABLE public.achievements
      RENAME COLUMN proof_url TO certificate_url;
  END IF;
END $$;

COMMIT;
