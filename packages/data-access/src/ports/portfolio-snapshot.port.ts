import type { PortfolioSnapshot } from "@portfolio/shared";

/**
 * Port for reading a complete L0-safe portfolio snapshot from a backing store.
 */
export interface PortfolioSnapshotSource {
  fetchSnapshot(): Promise<PortfolioSnapshot>;
}

/**
 * Port for persisting a serialized portfolio snapshot JSON payload to a cache or file target.
 */
export interface SnapshotCacheStore {
  writeSnapshot(json: string): Promise<void>;
}
