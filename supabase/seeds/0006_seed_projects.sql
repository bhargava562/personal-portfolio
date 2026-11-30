-- Seed data for public.projects (L0 public-safe, ordered: Orbit then BlockSafe)

BEGIN;

WITH target_profile AS (
  SELECT id
  FROM public.profile
  WHERE slug = 'main'
)
INSERT INTO public.projects (
  profile_id,
  slug,
  title,
  summary,
  marker_label,
  problem_statement,
  solution_summary,
  impact_summary,
  lessons_learned,
  tech_stack,
  live_url,
  github_url,
  video_url,
  display_order,
  updated_at
)
SELECT
  target_profile.id,
  seed.slug,
  seed.title,
  seed.summary,
  seed.marker_label,
  seed.problem_statement,
  seed.solution_summary,
  seed.impact_summary,
  seed.lessons_learned,
  seed.tech_stack,
  seed.live_url,
  seed.github_url,
  seed.video_url,
  seed.display_order,
  now()
FROM target_profile
CROSS JOIN (
  VALUES
    (
      'orbit',
      'Orbit - Developer Integration & Credential Failover Platform',
      'A developer integration and multi-key credential failover platform that tracks external API health in real time and automatically routes around rate limits, timeouts, and quota failures.',
      NULL::text,
      'External APIs outside AI and payments (such as maps, email, weather, and OCR) lack generalized request-time health tracking and automatic failover across multiple credentials when rate limits, timeouts, or quota failures occur.',
      'Designed a developer integration platform built around React, Spring Boot, and Supabase with an Access Router, Service Catalog, Integration Profile, Credential Vault, and live Credential Health States (LIVE -> THROTTLED -> RESTING -> REVOKED), scoped with Phase 1 auth and integration CRUD.',
      'Validated problem demand across four external API categories (maps, email, weather, OCR) via primary-source tool comparison and production failure evidence, establishing a scoped MVP foundation on orbit-platform.',
      'Prioritized problem validation before architecture, explicitly bounded scope away from payments and auto-discovery, and documented architectural decisions via ADRs rather than jumping straight into code.',
      ARRAY['Java', 'Spring Boot', 'React', 'Supabase', 'PostgreSQL'],
      NULL::text,
      'https://github.com/bhargava562/orbit-platform',
      NULL::text,
      1
    ),
    (
      'blocksafe',
      'BlockSafe - Cognitive Firewall & Honeypot',
      'An autonomous multi-agent cognitive firewall and scam honeypot that detects manipulative social-engineering narratives in real time and engages scammers safely.',
      'Hackathon Winner · 2nd Runner-Up',
      'Keyword and link filters miss manipulative narrative framing used in social engineering and scam messages.',
      'Built a containerized Python and FastAPI backend with a LangGraph multi-agent pipeline (Classifier, Router, and Honeypot agents) on Groq with Supabase persistence.',
      'Detected narrative scams under 2 seconds and won 2nd place (Rs 15,000) at SVCE Yet Another Hackathon 2026.',
      'Designed LangGraph state transitions, async Python workflows, and model failover handling while distinguishing hackathon execution from real-world market validation.',
      ARRAY['Python', 'FastAPI', 'LangGraph', 'Groq', 'Supabase', 'Docker'],
      NULL::text,
      'https://github.com/bhargava562/BlockSafe',
      NULL::text,
      2
    )
) AS seed(
  slug,
  title,
  summary,
  marker_label,
  problem_statement,
  solution_summary,
  impact_summary,
  lessons_learned,
  tech_stack,
  live_url,
  github_url,
  video_url,
  display_order
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  summary = EXCLUDED.summary,
  marker_label = EXCLUDED.marker_label,
  problem_statement = EXCLUDED.problem_statement,
  solution_summary = EXCLUDED.solution_summary,
  impact_summary = EXCLUDED.impact_summary,
  lessons_learned = EXCLUDED.lessons_learned,
  tech_stack = EXCLUDED.tech_stack,
  live_url = EXCLUDED.live_url,
  github_url = EXCLUDED.github_url,
  video_url = EXCLUDED.video_url,
  display_order = EXCLUDED.display_order,
  updated_at = now();

COMMIT;
