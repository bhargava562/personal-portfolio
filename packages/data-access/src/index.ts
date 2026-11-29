export * from "./repositories/projects.repository";
export * from "./repositories/profile.repository";
export * from "./repositories/resume.repository";
export * from "./repositories/analytics.repository";

export type {
  PortfolioSnapshotSource,
  SnapshotCacheStore,
} from "./ports/portfolio-snapshot.port";
export {
  SupabaseSnapshotAdapter,
  type SupabaseSnapshotAdapterConfig,
} from "./adapters/supabase-snapshot.adapter";
export {
  encodePortfolioSnapshot,
  buildPortfolioSnapshotJson,
} from "./sync/encode-snapshot";
