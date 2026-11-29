-- Seed data for public.achievements (L0 public-safe, priority-ordered: winning -> ranks -> finalists -> participation)

BEGIN;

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
  proof_url,
  display_order,
  updated_at
)
SELECT
  target_profile.id,
  seed.title,
  seed.organizer,
  seed.summary,
  seed.achieved_date,
  seed.proof_url,
  seed.display_order,
  now()
FROM target_profile
CROSS JOIN (
  VALUES
    (
      'Yet Another Hackathon 26',
      'Sri Venkateswara College of Engineering',
      '2nd Runner up - Rs 15000 at Yet Another Hackathon 26 hosted by Sri Venkateswara College of Engineering.',
      DATE '2026-02-21',
      NULL::text,
      1
    ),
    (
      'HackerRank Orchestrate 2026',
      'HackerRank',
      'Achieved Rank 452 / 12,885 (Top 3.5%) in HackerRank Orchestrate 2026.',
      NULL::date,
      NULL::text,
      2
    ),
    (
      'TCS CodeVita Season 13',
      'Tata Consultancy Services (TCS)',
      'Achieved Global Rank 16,875 in TCS CodeVita Season 13.',
      NULL::date,
      NULL::text,
      3
    ),
    (
      'HackNexa26',
      'GDGOC RMK Engineering College',
      'Top 10 Finalist at HackNexa26 organized by GDGOC RMK Engineering College (TN-Epic).',
      DATE '2026-01-08',
      NULL::text,
      4
    ),
    (
      'IOB - CyberNova Hackathon (PSB Hackathon Series)',
      'Indian Overseas Bank',
      'Top 11 Finalist at IOB - CyberNova Hackathon (PSB Hackathon Series) by Indian Overseas Bank.',
      DATE '2026-08-20',
      NULL::text,
      5
    ),
    (
      'UWA Hack for Impact 2026',
      'University of western Australia',
      'Top 15 Finalist at UWA Hack for Impact 2026.',
      DATE '2026-04-13',
      NULL::text,
      6
    ),
    (
      'WitchHunt',
      'HopeWorks Foundation (NGO)',
      'Top 40 Finalist in WitchHunt organized by HopeWorks Foundation (NGO).',
      DATE '2026-06-14',
      NULL::text,
      7
    ),
    (
      'EDII-TN - Nimirndhu Nil Hackathon Ideation Camp',
      'Entrepreneurship Development and Innovation Institute Tamil Nadu (EDII-TN) - Govt of Tamil Nadu',
      'Shortlisted and Participated in District Round at EDII-TN - Nimirndhu Nil Hackathon Ideation Camp.',
      DATE '2026-06-20',
      NULL::text,
      8
    )
) AS seed(
  title,
  organizer,
  summary,
  achieved_date,
  proof_url,
  display_order
)
ON CONFLICT (profile_id, title, organizer) DO UPDATE SET
  summary = EXCLUDED.summary,
  achieved_date = EXCLUDED.achieved_date,
  proof_url = EXCLUDED.proof_url,
  display_order = EXCLUDED.display_order,
  updated_at = now();

COMMIT;
