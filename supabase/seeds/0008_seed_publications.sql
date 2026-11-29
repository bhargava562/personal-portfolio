-- Seed data for public.publications (L0 public-safe, first author record with IEEE Xplore metadata)

BEGIN;

WITH target_profile AS (
  SELECT id
  FROM public.profile
  WHERE slug = 'main'
)
INSERT INTO public.publications (
  profile_id,
  title,
  publisher,
  venue,
  conference_dates,
  conference_location,
  published_date,
  doi,
  ieee_document_id,
  publication_url,
  authors,
  author_order,
  is_first_author,
  abstract,
  display_order,
  updated_at
)
SELECT
  target_profile.id,
  seed.title,
  seed.publisher,
  seed.venue,
  seed.conference_dates,
  seed.conference_location,
  seed.published_date,
  seed.doi,
  seed.ieee_document_id,
  seed.publication_url,
  seed.authors,
  seed.author_order,
  seed.is_first_author,
  seed.abstract,
  seed.display_order,
  now()
FROM target_profile
CROSS JOIN (
  VALUES
    (
      'Localized Optical Visibility Restoration System (LOVRS) for Real-Time Fog Mitigation using Thermoelectric Cooling and Acoustic Agglomeration',
      'IEEE',
      '2026 IEEE International Conference on Adaptive Intelligence, Modeling and Simulation (ICAIMS)',
      '28-30 July 2026',
      'Kota Kinabalu, Malaysia',
      DATE '2026-11-12',
      '10.1109/ICAIMS70921.2026.11766931',
      '11766931',
      'https://ieeexplore.ieee.org/document/11766931',
      ARRAY[
        'Bhargava A',
        'Bhaargav K C',
        'Chilaka Deekshitha',
        'Chidambarathanu K',
        'Umaeswari P'
      ],
      1,
      true,
      'Fog and smog make roads more prone to accidents, particularly on highways, bridges, and tunnels. Currently available fog mitigation and atmospheric water generation systems are often inefficient due to high energy consumption, bulky infrastructure, and slow response times. This paper presents the Localized Optical Visibility Restoration System (LOVRS), integrated with an Acoustic Fog Agglomeration Module (AFAM), to actively clear fog within a driver''s optical path in real time. The modular system is controlled by an Arduino microcontroller and combines thermoelectric cooling modules for moisture condensation with visibility feedback from a laser-photodiode module. The proposed architecture is light, modular and scalable and can be adopted in critical transportation zones. Experimental testing shows superior visibility and energy savings, along with effective fog mitigation, over traditional methods.',
      1
    )
) AS seed(
  title,
  publisher,
  venue,
  conference_dates,
  conference_location,
  published_date,
  doi,
  ieee_document_id,
  publication_url,
  authors,
  author_order,
  is_first_author,
  abstract,
  display_order
)
ON CONFLICT (profile_id, title, doi) DO UPDATE SET
  publisher = EXCLUDED.publisher,
  venue = EXCLUDED.venue,
  conference_dates = EXCLUDED.conference_dates,
  conference_location = EXCLUDED.conference_location,
  published_date = EXCLUDED.published_date,
  ieee_document_id = EXCLUDED.ieee_document_id,
  publication_url = EXCLUDED.publication_url,
  authors = EXCLUDED.authors,
  author_order = EXCLUDED.author_order,
  is_first_author = EXCLUDED.is_first_author,
  abstract = EXCLUDED.abstract,
  display_order = EXCLUDED.display_order,
  updated_at = now();

COMMIT;
