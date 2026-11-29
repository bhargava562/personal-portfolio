import {
  buildPortfolioSnapshotJson,
  type PortfolioSnapshotSource,
  type SnapshotCacheStore,
} from "@portfolio/data-access";

export interface PortfolioSyncCounts {
  profile: number;
  socialProfiles: number;
  skills: number;
  workExperience: number;
  volunteering: number;
  projects: number;
  achievements: number;
  publications: number;
}

export interface PortfolioSyncResult {
  ok: true;
  schemaVersion: number;
  generatedAt: string;
  counts: PortfolioSyncCounts;
}

let inFlightSync: Promise<PortfolioSyncResult> | null = null;

async function runPortfolioSync(
  source: PortfolioSnapshotSource,
  cacheStore: SnapshotCacheStore
): Promise<PortfolioSyncResult> {
  try {
    const { snapshot, json } = await buildPortfolioSnapshotJson(source);
    await cacheStore.writeSnapshot(json);

    return {
      ok: true,
      schemaVersion: snapshot.schemaVersion,
      generatedAt: snapshot.generatedAt,
      counts: {
        profile: 1,
        socialProfiles: snapshot.socialProfiles.length,
        skills: snapshot.skills.length,
        workExperience: snapshot.workExperience.length,
        volunteering: snapshot.volunteering.length,
        projects: snapshot.projects.length,
        achievements: snapshot.achievements.length,
        publications: snapshot.publications.length,
      },
    };
  } catch {
    throw new Error("Portfolio snapshot sync failed");
  }
}

/**
 * Executes a portfolio snapshot sync from source to cacheStore, coalescing
 * any overlapping in-flight syncs within the same worker isolate.
 */
export async function executePortfolioSync(
  source: PortfolioSnapshotSource,
  cacheStore: SnapshotCacheStore
): Promise<PortfolioSyncResult> {
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = runPortfolioSync(source, cacheStore).finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}
