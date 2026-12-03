import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  PORTFOLIO_SNAPSHOT_SCHEMA_VERSION,
  type PortfolioSnapshot,
  type SnapshotAchievement,
  type SnapshotProfile,
  type SnapshotProject,
  type SnapshotPublication,
  type SnapshotSkill,
  type SnapshotSocialProfile,
  type SnapshotVolunteering,
  type SnapshotWorkExperience,
} from "@portfolio/shared";
import type { PortfolioSnapshotSource } from "../ports/portfolio-snapshot.port";

export interface SupabaseSnapshotAdapterConfig {
  supabaseUrl?: string;
  supabaseKey?: string;
}

interface ProfileRow {
  id: string;
  slug: string;
  full_name: string;
  active_role: string;
  headline: string;
  career_summary: string;
  opportunities_seeking: string;
  location: string;
  email: string;
  resume_url: string;
  updated_at: string;
}

interface SocialProfileRow {
  id: string;
  platform: string;
  profile_url: string;
  display_order: number;
}

interface SkillRow {
  id: string;
  name: string;
  category: string;
  proficiency: number;
  proof_text: string;
  display_order: number;
}

interface WorkExperienceRow {
  id: string;
  role_title: string;
  organization: string;
  employment_type: string;
  location: string;
  start_date: string;
  end_date: string | null;
  highlights: string[] | null;
  display_order: number;
}

interface VolunteeringRow {
  id: string;
  role_title: string;
  organization: string;
  start_date: string;
  end_date: string | null;
  highlights: string[] | null;
  display_order: number;
}

interface ProjectRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  marker_label: string | null;
  problem_statement: string;
  solution_summary: string;
  impact_summary: string;
  lessons_learned: string;
  tech_stack: string[] | null;
  live_url: string | null;
  github_url: string | null;
  video_url: string | null;
  display_order: number;
}

interface AchievementRow {
  id: string;
  title: string;
  organizer: string | null;
  summary: string;
  achieved_date: string | null;
  certificate_url: string | null;
  image_url: string | null;
  linkedin_url: string | null;
  marker_type: SnapshotAchievement["markerType"];
  marker_label: string;
  sort_order: number;
  highlights: string[] | null;
  display_order: number;
}

interface PublicationRow {
  id: string;
  title: string;
  publisher: string;
  venue: string;
  conference_dates: string | null;
  conference_location: string | null;
  published_date: string | null;
  doi: string | null;
  ieee_document_id: string | null;
  publication_url: string | null;
  authors: string[] | null;
  author_order: number;
  is_first_author: boolean;
  abstract: string;
  display_order: number;
}

interface GlobalWithProcess {
  process?: {
    env?: Record<string, string | undefined>;
  };
}

function readEnvVar(name: string): string | undefined {
  const env = (globalThis as GlobalWithProcess).process?.env;
  if (!env) {
    return undefined;
  }
  const value = env[name]?.trim();
  return value && value.length > 0 ? value : undefined;
}

function resolveSupabaseCredentials(config?: SupabaseSnapshotAdapterConfig): {
  url: string;
  key: string;
} {
  const url = config?.supabaseUrl?.trim() || readEnvVar("SUPABASE_URL");
  const key =
    config?.supabaseKey?.trim() ||
    readEnvVar("SUPABASE_SECRET_KEY") ||
    readEnvVar("SUPABASE_SERVICE_ROLE_KEY");

  const missing: string[] = [];
  if (!url) {
    missing.push("SUPABASE_URL");
  }
  if (!key) {
    missing.push("SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)");
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required Supabase server configuration: ${missing.join(", ")}`,
    );
  }

  return { url: url!, key: key! };
}

function assertQueryOk<T>(
  table: string,
  result: { data: T | null; error: { message: string } | null },
): T {
  if (result.error) {
    throw new Error(`Failed to query table "${table}": ${result.error.message}`);
  }
  if (result.data === null) {
    throw new Error(`Query for table "${table}" returned null data`);
  }
  return result.data;
}

/**
 * Normalizes an achievement image reference from Postgres.
 * Preserves relative storage suffixes (e.g. `achievements/yetanother.webp`)
 * so `apps/web` resolves them against `SUPABASE_STORAGE_URL` without hardcoding project URLs.
 */
function normalizeAchievementImageRef(
  rawImageUrl: string | null | undefined,
): string | null {
  if (typeof rawImageUrl !== "string") {
    return null;
  }
  const trimmed = rawImageUrl.trim();
  if (!trimmed) {
    return null;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return trimmed.replace(/^\/+/, "");
}

/**
 * Supabase adapter implementing PortfolioSnapshotSource.
 * Uses explicit L0-safe column projections and transforms snake_case rows into camelCase domain types.
 */
export class SupabaseSnapshotAdapter implements PortfolioSnapshotSource {
  private readonly client: SupabaseClient;

  constructor(config?: SupabaseSnapshotAdapterConfig) {
    const { url, key } = resolveSupabaseCredentials(config);
    this.client = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  async fetchSnapshot(): Promise<PortfolioSnapshot> {
    const profileResult = await this.client
      .from("profile")
      .select(
        "id, slug, full_name, active_role, headline, career_summary, opportunities_seeking, location, email, resume_url, updated_at",
      )
      .eq("slug", "main")
      .single<ProfileRow>();

    const profileRow = assertQueryOk("profile", profileResult);
    const profileId = profileRow.id;

    const [
      socialResult,
      skillsResult,
      workResult,
      volunteeringResult,
      projectsResult,
      achievementsResult,
      publicationsResult,
    ] = await Promise.all([
      this.client
        .from("social_profiles")
        .select("id, platform, profile_url, display_order")
        .eq("profile_id", profileId)
        .returns<SocialProfileRow[]>(),
      this.client
        .from("skills")
        .select("id, name, category, proficiency, proof_text, display_order")
        .eq("profile_id", profileId)
        .returns<SkillRow[]>(),
      this.client
        .from("work_experience")
        .select(
          "id, role_title, organization, employment_type, location, start_date, end_date, highlights, display_order",
        )
        .eq("profile_id", profileId)
        .returns<WorkExperienceRow[]>(),
      this.client
        .from("volunteering")
        .select(
          "id, role_title, organization, start_date, end_date, highlights, display_order",
        )
        .eq("profile_id", profileId)
        .returns<VolunteeringRow[]>(),
      this.client
        .from("projects")
        .select(
          "id, slug, title, summary, marker_label, problem_statement, solution_summary, impact_summary, lessons_learned, tech_stack, live_url, github_url, video_url, display_order",
        )
        .eq("profile_id", profileId)
        .returns<ProjectRow[]>(),
      this.client
        .from("achievements")
        .select(
          "id, title, organizer, summary, achieved_date, certificate_url, image_url, linkedin_url, marker_type, marker_label, sort_order, highlights, display_order",
        )
        .eq("profile_id", profileId)
        .order("sort_order", { ascending: true })
        .order("display_order", { ascending: true })
        .returns<AchievementRow[]>(),
      this.client
        .from("publications")
        .select(
          "id, title, publisher, venue, conference_dates, conference_location, published_date, doi, ieee_document_id, publication_url, authors, author_order, is_first_author, abstract, display_order",
        )
        .eq("profile_id", profileId)
        .returns<PublicationRow[]>(),
    ]);

    const profile: SnapshotProfile = {
      id: profileRow.id,
      slug: profileRow.slug,
      fullName: profileRow.full_name,
      activeRole: profileRow.active_role,
      headline: profileRow.headline,
      careerSummary: profileRow.career_summary,
      opportunitiesSeeking: profileRow.opportunities_seeking,
      location: profileRow.location,
      email: profileRow.email,
      resumeUrl: profileRow.resume_url,
      updatedAt: profileRow.updated_at,
    };

    const socialProfiles: SnapshotSocialProfile[] = assertQueryOk(
      "social_profiles",
      socialResult,
    ).map((row) => ({
      id: row.id,
      platform: row.platform,
      profileUrl: row.profile_url,
      displayOrder: row.display_order,
    }));

    const skills: SnapshotSkill[] = assertQueryOk("skills", skillsResult).map(
      (row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        proficiency: row.proficiency,
        proofText: row.proof_text,
        displayOrder: row.display_order,
      }),
    );

    const workExperience: SnapshotWorkExperience[] = assertQueryOk(
      "work_experience",
      workResult,
    ).map((row) => ({
      id: row.id,
      roleTitle: row.role_title,
      organization: row.organization,
      employmentType: row.employment_type,
      location: row.location,
      startDate: row.start_date,
      endDate: row.end_date,
      highlights: row.highlights ?? [],
      displayOrder: row.display_order,
    }));

    const volunteering: SnapshotVolunteering[] = assertQueryOk(
      "volunteering",
      volunteeringResult,
    ).map((row) => ({
      id: row.id,
      roleTitle: row.role_title,
      organization: row.organization,
      startDate: row.start_date,
      endDate: row.end_date,
      highlights: row.highlights ?? [],
      displayOrder: row.display_order,
    }));

    const projects: SnapshotProject[] = assertQueryOk(
      "projects",
      projectsResult,
    ).map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      markerLabel: row.marker_label,
      problemStatement: row.problem_statement,
      solutionSummary: row.solution_summary,
      impactSummary: row.impact_summary,
      lessonsLearned: row.lessons_learned,
      techStack: row.tech_stack ?? [],
      liveUrl: row.live_url,
      githubUrl: row.github_url,
      videoUrl: row.video_url,
      displayOrder: row.display_order,
    }));

    const achievements: SnapshotAchievement[] = assertQueryOk(
      "achievements",
      achievementsResult,
    ).map((row) => ({
      id: row.id,
      title: row.title,
      organizer: row.organizer,
      summary: row.summary,
      achievedDate: row.achieved_date,
      certificateUrl: row.certificate_url,
      imageUrl: normalizeAchievementImageRef(row.image_url),
      linkedinUrl: row.linkedin_url,
      markerType: row.marker_type,
      markerLabel: row.marker_label,
      sortOrder: row.sort_order,
      highlights: Array.isArray(row.highlights) ? row.highlights : [],
      displayOrder: row.display_order,
    }));

    const publications: SnapshotPublication[] = assertQueryOk(
      "publications",
      publicationsResult,
    ).map((row) => ({
      id: row.id,
      title: row.title,
      publisher: row.publisher,
      venue: row.venue,
      conferenceDates: row.conference_dates,
      conferenceLocation: row.conference_location,
      publishedDate: row.published_date,
      doi: row.doi,
      ieeeDocumentId: row.ieee_document_id,
      publicationUrl: row.publication_url,
      authors: row.authors ?? [],
      authorOrder: row.author_order,
      isFirstAuthor: row.is_first_author,
      abstract: row.abstract,
      displayOrder: row.display_order,
    }));

    return {
      schemaVersion: PORTFOLIO_SNAPSHOT_SCHEMA_VERSION,
      generatedAt: new Date().toISOString(),
      profile,
      socialProfiles,
      skills,
      workExperience,
      volunteering,
      projects,
      achievements,
      publications,
    };
  }
}
