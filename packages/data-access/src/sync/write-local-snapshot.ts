import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { SnapshotCacheStore } from "../ports/portfolio-snapshot.port";

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_LOCAL_SNAPSHOT_PATH = resolve(
  CURRENT_DIR,
  "../../../../apps/web/src/data/portfolio.json",
);

interface WriteLockState {
  inFlight: Promise<void> | null;
  dirty: boolean;
  latestJson: string | null;
}

const lockByPath = new Map<string, WriteLockState>();

function getLockState(targetPath: string): WriteLockState {
  let state = lockByPath.get(targetPath);
  if (!state) {
    state = { inFlight: null, dirty: false, latestJson: null };
    lockByPath.set(targetPath, state);
  }
  return state;
}

async function performAtomicWrite(
  targetPath: string,
  json: string,
): Promise<void> {
  const dir = dirname(targetPath);
  const tmpPath = join(dir, ".portfolio.json.tmp");
  await mkdir(dir, { recursive: true });
  await writeFile(tmpPath, json, "utf8");
  await rename(tmpPath, targetPath);
}

/**
 * Atomically writes a portfolio snapshot JSON string to disk using a temporary
 * file and rename, guarded by an in-process concurrency lock and dirty-flag re-run.
 */
export async function writeLocalSnapshot(
  json: string,
  targetPath: string = DEFAULT_LOCAL_SNAPSHOT_PATH,
): Promise<void> {
  const resolvedTarget = resolve(targetPath);
  const state = getLockState(resolvedTarget);
  state.latestJson = json;
  state.dirty = true;

  if (state.inFlight) {
    return state.inFlight;
  }

  state.inFlight = (async () => {
    try {
      while (state.dirty) {
        state.dirty = false;
        const payload = state.latestJson;
        if (payload !== null) {
          await performAtomicWrite(resolvedTarget, payload);
        }
      }
    } finally {
      state.inFlight = null;
      state.dirty = false;
      state.latestJson = null;
    }
  })();

  return state.inFlight;
}

/**
 * Node.js local filesystem implementation of SnapshotCacheStore.
 */
export class LocalSnapshotCacheStore implements SnapshotCacheStore {
  private readonly targetPath: string;

  constructor(targetPath: string = DEFAULT_LOCAL_SNAPSHOT_PATH) {
    this.targetPath = targetPath;
  }

  async writeSnapshot(json: string): Promise<void> {
    await writeLocalSnapshot(json, this.targetPath);
  }
}
