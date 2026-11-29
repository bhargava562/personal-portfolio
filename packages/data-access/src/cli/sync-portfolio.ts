import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

// Allow Node 26 native TypeScript execution to resolve extensionless relative
// `.ts` imports across workspace packages (e.g. `@portfolio/shared`).
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !/\.(?:ts|tsx|mts|cts|js|mjs|cjs|json)$/i.test(specifier) &&
      context.parentURL?.startsWith("file:")
    ) {
      const candidate = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(fileURLToPath(candidate))) {
        return nextResolve(candidate.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

async function main(): Promise<void> {
  const [
    { SupabaseSnapshotAdapter },
    { buildPortfolioSnapshotJson },
    { LocalSnapshotCacheStore, DEFAULT_LOCAL_SNAPSHOT_PATH },
  ] = await Promise.all([
    import("../adapters/supabase-snapshot.adapter"),
    import("../sync/encode-snapshot"),
    import("../sync/write-local-snapshot"),
  ]);

  const source = new SupabaseSnapshotAdapter();
  const { snapshot, json } = await buildPortfolioSnapshotJson(source);
  const store = new LocalSnapshotCacheStore(DEFAULT_LOCAL_SNAPSHOT_PATH);
  await store.writeSnapshot(json);

  const counts = {
    profile: 1,
    socialProfiles: snapshot.socialProfiles.length,
    skills: snapshot.skills.length,
    workExperience: snapshot.workExperience.length,
    volunteering: snapshot.volunteering.length,
    projects: snapshot.projects.length,
    achievements: snapshot.achievements.length,
    publications: snapshot.publications.length,
  };

  console.log(
    JSON.stringify({
      ok: true,
      schemaVersion: snapshot.schemaVersion,
      generatedAt: snapshot.generatedAt,
      outputPath: DEFAULT_LOCAL_SNAPSHOT_PATH,
      counts,
    }),
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[sync:portfolio] Failed: ${message}`);
  const proc = (globalThis as { process?: { exitCode?: number } }).process;
  if (proc) {
    proc.exitCode = 1;
  }
});
