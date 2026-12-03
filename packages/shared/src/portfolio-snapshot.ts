import { z } from "zod";

export const PORTFOLIO_SNAPSHOT_SCHEMA_VERSION = 1 as const;

const DATA_URI_REGEX = /^\s*data:/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Rejects `data:` URIs (including base64-encoded binary payloads) to enforce L0 text/URL-only snapshots.
 */
const L0SafeStringSchema = z
  .string()
  .refine((value) => !DATA_URI_REGEX.test(value), {
    message: "Inline data URIs / base64 payloads are forbidden in L0 snapshots",
  });

const NonEmptyL0StringSchema = L0SafeStringSchema.refine(
  (value) => value.trim().length > 0,
  { message: "Expected a non-empty string" },
);

const SafeHttpUrlSchema = L0SafeStringSchema.refine(
  (value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  },
  { message: "Expected a valid http:// or https:// URL" },
);

const STORAGE_SUFFIX_REGEX = /^[a-z0-9][a-z0-9/_.-]*$/i;

/**
 * Accepts either an external http(s) URL or a safe relative storage object suffix
 * (e.g. `achievements/yetanother.webp`) resolved via `SUPABASE_STORAGE_URL` at build/render time.
 */
const SafeStorageOrHttpUrlSchema = L0SafeStringSchema.refine(
  (value) => {
    const trimmed = value.trim();
    if (!trimmed) {
      return false;
    }
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    }
    return (
      !trimmed.startsWith("/") &&
      !trimmed.includes("..") &&
      !trimmed.includes("\\") &&
      STORAGE_SUFFIX_REGEX.test(trimmed)
    );
  },
  { message: "Expected a valid http(s) URL or relative storage object path" },
);

/**
 * Resume URLs may be either an external http(s) URL or a root-relative path (e.g. `/resume`).
 */
const SafeResumeUrlSchema = L0SafeStringSchema.refine(
  (value) => {
    if (value.startsWith("/") && !value.startsWith("//")) {
      return value.length > 1;
    }
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  },
  { message: "Expected a valid http(s) URL or root-relative path" },
);

const IsoDateSchema = z
  .string()
  .regex(ISO_DATE_REGEX, "Expected YYYY-MM-DD date string");

const IsoDateTimeSchema = z.string().refine(
  (value) => !Number.isNaN(Date.parse(value)),
  { message: "Expected a valid ISO-8601 timestamp string" },
);

export const SnapshotProfileSchema = z
  .object({
    id: z.string().uuid(),
    slug: NonEmptyL0StringSchema,
    fullName: NonEmptyL0StringSchema,
    activeRole: NonEmptyL0StringSchema,
    headline: NonEmptyL0StringSchema,
    careerSummary: NonEmptyL0StringSchema,
    opportunitiesSeeking: NonEmptyL0StringSchema,
    location: NonEmptyL0StringSchema,
    email: z.string().email(),
    resumeUrl: SafeResumeUrlSchema,
    updatedAt: IsoDateTimeSchema,
  })
  .strict();
export type SnapshotProfile = z.infer<typeof SnapshotProfileSchema>;

export const SnapshotSocialProfileSchema = z
  .object({
    id: z.string().uuid(),
    platform: NonEmptyL0StringSchema,
    profileUrl: SafeHttpUrlSchema,
    displayOrder: z.number().int(),
  })
  .strict();
export type SnapshotSocialProfile = z.infer<typeof SnapshotSocialProfileSchema>;

export const SnapshotSkillSchema = z
  .object({
    id: z.string().uuid(),
    name: NonEmptyL0StringSchema,
    category: NonEmptyL0StringSchema,
    proficiency: z.number().int().min(0).max(100),
    proofText: L0SafeStringSchema,
    displayOrder: z.number().int(),
  })
  .strict();
export type SnapshotSkill = z.infer<typeof SnapshotSkillSchema>;

export const SnapshotWorkExperienceSchema = z
  .object({
    id: z.string().uuid(),
    roleTitle: NonEmptyL0StringSchema,
    organization: NonEmptyL0StringSchema,
    employmentType: NonEmptyL0StringSchema,
    location: NonEmptyL0StringSchema,
    startDate: IsoDateSchema,
    endDate: IsoDateSchema.nullable(),
    highlights: z.array(NonEmptyL0StringSchema),
    displayOrder: z.number().int(),
  })
  .strict();
export type SnapshotWorkExperience = z.infer<
  typeof SnapshotWorkExperienceSchema
>;

export const SnapshotVolunteeringSchema = z
  .object({
    id: z.string().uuid(),
    roleTitle: NonEmptyL0StringSchema,
    organization: NonEmptyL0StringSchema,
    startDate: IsoDateSchema,
    endDate: IsoDateSchema.nullable(),
    highlights: z.array(NonEmptyL0StringSchema),
    displayOrder: z.number().int(),
  })
  .strict();
export type SnapshotVolunteering = z.infer<typeof SnapshotVolunteeringSchema>;

export const SnapshotProjectSchema = z
  .object({
    id: z.string().uuid(),
    slug: NonEmptyL0StringSchema,
    title: NonEmptyL0StringSchema,
    problemStatement: NonEmptyL0StringSchema,
    summary: NonEmptyL0StringSchema,
    markerLabel: NonEmptyL0StringSchema.nullable(),
    solutionSummary: NonEmptyL0StringSchema,
    impactSummary: NonEmptyL0StringSchema,
    lessonsLearned: NonEmptyL0StringSchema,
    techStack: z.array(NonEmptyL0StringSchema),
    liveUrl: SafeHttpUrlSchema.nullable(),
    githubUrl: SafeHttpUrlSchema.nullable(),
    videoUrl: SafeHttpUrlSchema.nullable(),
    displayOrder: z.number().int(),
  })
  .strict();
export type SnapshotProject = z.infer<typeof SnapshotProjectSchema>;
export type PortfolioProject = SnapshotProject;

export const SnapshotAchievementSchema = z
  .object({
    id: z.string().uuid(),
    title: NonEmptyL0StringSchema,
    organizer: NonEmptyL0StringSchema.nullable(),
    summary: NonEmptyL0StringSchema,
    achievedDate: IsoDateSchema.nullable(),
    certificateUrl: SafeHttpUrlSchema.nullable(),
    imageUrl: SafeStorageOrHttpUrlSchema.nullable(),
    linkedinUrl: SafeHttpUrlSchema.nullable(),
    markerType: z.enum([
      "winner",
      "runner_up",
      "finalist",
      "competitor",
      "participant",
    ]),
    markerLabel: NonEmptyL0StringSchema,
    sortOrder: z.number().int(),
    highlights: z.array(NonEmptyL0StringSchema).default([]),
    displayOrder: z.number().int(),
  })
  .strict();
export type SnapshotAchievement = z.infer<typeof SnapshotAchievementSchema>;

export const SnapshotPublicationSchema = z
  .object({
    id: z.string().uuid(),
    title: NonEmptyL0StringSchema,
    publisher: NonEmptyL0StringSchema,
    venue: NonEmptyL0StringSchema,
    conferenceDates: NonEmptyL0StringSchema.nullable(),
    conferenceLocation: NonEmptyL0StringSchema.nullable(),
    publishedDate: IsoDateSchema.nullable(),
    doi: NonEmptyL0StringSchema.nullable(),
    ieeeDocumentId: NonEmptyL0StringSchema.nullable(),
    publicationUrl: SafeHttpUrlSchema.nullable(),
    authors: z.array(NonEmptyL0StringSchema),
    authorOrder: z.number().int().min(1),
    isFirstAuthor: z.boolean(),
    abstract: NonEmptyL0StringSchema,
    displayOrder: z.number().int(),
  })
  .strict();
export type SnapshotPublication = z.infer<typeof SnapshotPublicationSchema>;

export const PortfolioSnapshotSchema = z
  .object({
    schemaVersion: z.literal(PORTFOLIO_SNAPSHOT_SCHEMA_VERSION),
    generatedAt: IsoDateTimeSchema,
    profile: SnapshotProfileSchema,
    socialProfiles: z.array(SnapshotSocialProfileSchema),
    skills: z.array(SnapshotSkillSchema),
    workExperience: z.array(SnapshotWorkExperienceSchema),
    volunteering: z.array(SnapshotVolunteeringSchema),
    projects: z.array(SnapshotProjectSchema),
    achievements: z.array(SnapshotAchievementSchema),
    publications: z.array(SnapshotPublicationSchema),
  })
  .strict();
export type PortfolioSnapshot = z.infer<typeof PortfolioSnapshotSchema>;
