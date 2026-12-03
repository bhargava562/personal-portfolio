import {
  PORTFOLIO_SNAPSHOT_SCHEMA_VERSION,
  PortfolioSnapshotSchema,
  type PortfolioSnapshot,
} from "@portfolio/shared";
import type { PortfolioSnapshotSource } from "../ports/portfolio-snapshot.port";

const ISO_DATE_PREFIX_REGEX = /^(\d{4}-\d{2}-\d{2})/;

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeDate(value: string | null | undefined): string | null {
  const normalized = normalizeOptionalString(value);
  if (!normalized) {
    return null;
  }
  const prefixMatch = ISO_DATE_PREFIX_REGEX.exec(normalized);
  if (prefixMatch?.[1]) {
    return prefixMatch[1];
  }
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return normalized;
  }
  return parsed.toISOString().slice(0, 10);
}

function normalizeRequiredDate(value: string): string {
  return normalizeDate(value) ?? "";
}

function normalizeStringArray(values: readonly string[] | null | undefined): string[] {
  if (!Array.isArray(values)) {
    return [];
  }
  return values
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function sortByDisplayOrder<T extends { displayOrder: number; id: string }>(
  items: readonly T[],
): T[] {
  return [...items].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.id.localeCompare(b.id),
  );
}

/**
 * Normalizes nulls, arrays, booleans, and dates, sorts each collection deterministically
 * by displayOrder ASC (tie-broken by id ASC), validates against PortfolioSnapshotSchema,
 * and serializes to deterministic pretty-printed UTF-8 JSON.
 */
export function encodePortfolioSnapshot(raw: PortfolioSnapshot): {
  snapshot: PortfolioSnapshot;
  json: string;
} {
  const normalized: PortfolioSnapshot = {
    schemaVersion: PORTFOLIO_SNAPSHOT_SCHEMA_VERSION,
    generatedAt: raw.generatedAt,
    profile: {
      id: raw.profile.id,
      slug: raw.profile.slug.trim(),
      fullName: raw.profile.fullName.trim(),
      activeRole: raw.profile.activeRole.trim(),
      headline: raw.profile.headline.trim(),
      careerSummary: raw.profile.careerSummary.trim(),
      opportunitiesSeeking: raw.profile.opportunitiesSeeking.trim(),
      location: raw.profile.location.trim(),
      email: raw.profile.email.trim(),
      resumeUrl: raw.profile.resumeUrl.trim(),
      updatedAt: raw.profile.updatedAt,
    },
    socialProfiles: sortByDisplayOrder(
      raw.socialProfiles.map((item) => ({
        id: item.id,
        platform: item.platform.trim(),
        profileUrl: item.profileUrl.trim(),
        displayOrder: item.displayOrder,
      })),
    ),
    skills: sortByDisplayOrder(
      raw.skills.map((item) => ({
        id: item.id,
        name: item.name.trim(),
        category: item.category.trim(),
        proficiency: item.proficiency,
        proofText: item.proofText.trim(),
        displayOrder: item.displayOrder,
      })),
    ),
    workExperience: sortByDisplayOrder(
      raw.workExperience.map((item) => ({
        id: item.id,
        roleTitle: item.roleTitle.trim(),
        organization: item.organization.trim(),
        employmentType: item.employmentType.trim(),
        location: item.location.trim(),
        startDate: normalizeRequiredDate(item.startDate),
        endDate: normalizeDate(item.endDate),
        highlights: normalizeStringArray(item.highlights),
        displayOrder: item.displayOrder,
      })),
    ),
    volunteering: sortByDisplayOrder(
      raw.volunteering.map((item) => ({
        id: item.id,
        roleTitle: item.roleTitle.trim(),
        organization: item.organization.trim(),
        startDate: normalizeRequiredDate(item.startDate),
        endDate: normalizeDate(item.endDate),
        highlights: normalizeStringArray(item.highlights),
        displayOrder: item.displayOrder,
      })),
    ),
    projects: sortByDisplayOrder(
      raw.projects.map((item) => ({
        id: item.id,
        slug: item.slug.trim(),
        title: item.title.trim(),
        summary: item.summary.trim(),
        markerLabel: normalizeOptionalString(item.markerLabel),
        problemStatement: item.problemStatement.trim(),
        solutionSummary: item.solutionSummary.trim(),
        impactSummary: item.impactSummary.trim(),
        lessonsLearned: item.lessonsLearned.trim(),
        techStack: normalizeStringArray(item.techStack),
        liveUrl: normalizeOptionalString(item.liveUrl),
        githubUrl: normalizeOptionalString(item.githubUrl),
        videoUrl: normalizeOptionalString(item.videoUrl),
        displayOrder: item.displayOrder,
      })),
    ),
    achievements: [...raw.achievements]
      .map((item) => ({
        id: item.id,
        title: item.title.trim(),
        organizer: normalizeOptionalString(item.organizer),
        summary: item.summary.trim(),
        achievedDate: normalizeDate(item.achievedDate),
        certificateUrl: normalizeOptionalString(item.certificateUrl),
        imageUrl: normalizeOptionalString(item.imageUrl),
        linkedinUrl: normalizeOptionalString(item.linkedinUrl),
        markerType: item.markerType,
        markerLabel: item.markerLabel.trim(),
        sortOrder: item.sortOrder,
        highlights: normalizeStringArray(item.highlights),
        displayOrder: item.displayOrder,
      }))
      .sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          a.displayOrder - b.displayOrder ||
          a.id.localeCompare(b.id),
      ),
    publications: sortByDisplayOrder(
      raw.publications.map((item) => ({
        id: item.id,
        title: item.title.trim(),
        publisher: item.publisher.trim(),
        venue: item.venue.trim(),
        conferenceDates: normalizeOptionalString(item.conferenceDates),
        conferenceLocation: normalizeOptionalString(item.conferenceLocation),
        publishedDate: normalizeDate(item.publishedDate),
        doi: normalizeOptionalString(item.doi),
        ieeeDocumentId: normalizeOptionalString(item.ieeeDocumentId),
        publicationUrl: normalizeOptionalString(item.publicationUrl),
        authors: normalizeStringArray(item.authors),
        authorOrder: item.authorOrder,
        isFirstAuthor: Boolean(item.isFirstAuthor),
        abstract: item.abstract.trim(),
        displayOrder: item.displayOrder,
      })),
    ),
  };

  const validated = PortfolioSnapshotSchema.parse(normalized);
  const json = `${JSON.stringify(validated, null, 2)}\n`;

  return { snapshot: validated, json };
}

/**
 * Fetches a portfolio snapshot from the given source, normalizes, validates,
 * and serializes it into deterministic JSON for both CLI and edge sync workers.
 */
export async function buildPortfolioSnapshotJson(
  source: PortfolioSnapshotSource,
): Promise<{ snapshot: PortfolioSnapshot; json: string }> {
  const raw = await source.fetchSnapshot();
  return encodePortfolioSnapshot(raw);
}
