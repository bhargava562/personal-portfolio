-- Seed data for public.achievements (L0 public-safe, 7 curated achievements ordered 1..7)

BEGIN;

WITH target_profile AS (
  SELECT id
  FROM public.profile
  WHERE slug = 'main'
)
DELETE FROM public.achievements
USING target_profile
WHERE public.achievements.profile_id = target_profile.id
  AND public.achievements.title IN ('HackNexa26', 'UWA Hack for Impact 2026');

WITH target_profile AS (
  SELECT id
  FROM public.profile
  WHERE slug = 'main'
)
INSERT INTO public.achievements (
  profile_id,
  title,
  organizer,
  summary,
  achieved_date,
  certificate_url,
  image_url,
  linkedin_url,
  marker_type,
  marker_label,
  sort_order,
  highlights,
  display_order,
  updated_at
)
SELECT
  target_profile.id,
  seed.title,
  seed.organizer,
  seed.summary,
  seed.achieved_date,
  seed.certificate_url,
  seed.image_url,
  seed.linkedin_url,
  seed.marker_type,
  seed.marker_label,
  seed.sort_order,
  seed.highlights,
  seed.display_order,
  now()
FROM target_profile
CROSS JOIN (
  VALUES
    (
      'Yet Another Hackathon 26',
      'Sri Venkateswara College of Engineering',
      '2nd Runner-Up (Rs 15,000) at Yet Another Hackathon 26 hosted by Sri Venkateswara College of Engineering.',
      DATE '2026-02-21',
      'https://drive.google.com/file/d/1qBooJOub31M-3foz2Nl9BKIcMQAMjqNb/view?usp=drive_link',
      'achievements/yetanother.webp',
      'https://lnkd.in/p/dk4qSVec',
      'runner_up',
      '2nd Runner-Up',
      1,
      '[]'::jsonb,
      1
    ),
    (
      'IOB - CyberNova Hackathon (PSB Hackathon Series)',
      'Indian Overseas Bank',
      'Top 11 Finalist at IOB - CyberNova Hackathon (PSB Hackathon Series) by Indian Overseas Bank.',
      DATE '2026-08-20',
      NULL::text,
      NULL::text,
      NULL::text,
      'finalist',
      'Top 11 Finalist',
      2,
      '[]'::jsonb,
      2
    ),
    (
      'EDII-TN - Nimirndhu Nil Hackathon Ideation Camp',
      'Entrepreneurship Development and Innovation Institute Tamil Nadu (EDII-TN) - Govt of Tamil Nadu',
      'Shortlisted and Participated in District Round at EDII-TN - Nimirndhu Nil Hackathon Ideation Camp.',
      DATE '2026-06-20',
      'https://drive.google.com/file/d/1JWNCW2lPe3VEiodWFMKW0P9oyJsXKUQ9/view?usp=drive_link',
      'achievements/edii-tn.webp',
      'https://lnkd.in/p/d-VWdZkq',
      'participant',
      'District Round',
      3,
      '[]'::jsonb,
      3
    ),
    (
      'CSBS Tech Club Presentation',
      'R.M.K. Engineering College - CSBS Tech Club',
      'First Prize (Rs 5,000) at RMKEC CSBS Tech Club Presentation with teammate Dinesh Karthik L.',
      NULL::date,
      'https://drive.google.com/file/d/1zl89RePPRDJEAKiANDJWmNdkCegOVqc5/view?usp=drive_link',
      'achievements/csbs-tech-club-presentation.webp',
      'https://lnkd.in/p/dUSJFdPZ',
      'winner',
      '1st Prize',
      4,
      '["1st Prize — Rs 5,000", "Teammate: Dinesh Karthik L"]'::jsonb,
      4
    ),
    (
      'WitchHunt',
      'HopeWorks Foundation (NGO)',
      'Presented LOVRS (Localized Optical Visibility Restoration System) at WitchHunt Grand Finale with teammates Ashnika G and Monika T (RMK Engineering College).',
      DATE '2026-06-14',
      'https://drive.google.com/file/d/1MPukG6IDmpRkG6dx0u8a4nz0igSh4QJZ/view?usp=drive_link',
      'achievements/witch-hunt.webp',
      'https://lnkd.in/p/duB5VERu',
      'finalist',
      'Grand Finale',
      5,
      '["Top 40 Finalist", "Project: LOVRS", "Teammates: Ashnika G, Monika T"]'::jsonb,
      5
    ),
    (
      'HackerRank Orchestrate 2026',
      'HackerRank',
      'Achieved Rank 452 / 12,885 (Top 3.5%) in HackerRank Orchestrate 2026.',
      NULL::date,
      NULL::text,
      'achievements/hackerrank_orch.webp',
      'https://lnkd.in/p/dA7fBpWK',
      'competitor',
      'Top 3.5% · Rank 452',
      6,
      '[]'::jsonb,
      6
    ),
    (
      'TCS CodeVita Season 13',
      'Tata Consultancy Services (TCS)',
      'Achieved Global Rank 16,875 in TCS CodeVita Season 13.',
      NULL::date,
      'https://drive.google.com/file/d/1N2X1EiECdRuu5Gpk1_uw5yKxBJ4mjXST/view?usp=drive_link',
      'achievements/TCS_CodeVita_Season13_bhargava_ak.webp',
      'https://lnkd.in/p/d-RfM43e',
      'competitor',
      'Global Rank 16,875',
      7,
      '[]'::jsonb,
      7
    )
) AS seed(
  title,
  organizer,
  summary,
  achieved_date,
  certificate_url,
  image_url,
  linkedin_url,
  marker_type,
  marker_label,
  sort_order,
  highlights,
  display_order
)
ON CONFLICT (profile_id, title, organizer) DO UPDATE SET
  summary = EXCLUDED.summary,
  achieved_date = EXCLUDED.achieved_date,
  certificate_url = EXCLUDED.certificate_url,
  image_url = EXCLUDED.image_url,
  linkedin_url = EXCLUDED.linkedin_url,
  marker_type = EXCLUDED.marker_type,
  marker_label = EXCLUDED.marker_label,
  sort_order = EXCLUDED.sort_order,
  highlights = EXCLUDED.highlights,
  display_order = EXCLUDED.display_order,
  updated_at = now();

COMMIT;
