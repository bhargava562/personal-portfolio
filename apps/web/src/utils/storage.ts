import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sanitizeHttpUrl } from "./security";

interface ImportMetaWithEnv {
  env?: Record<string, string | undefined>;
}

interface WranglerConfig {
  vars?: Record<string, unknown>;
}

let cachedWranglerStorageUrl: string | null | undefined;

function stripJsonc(raw: string): string {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/,\s*([}\]])/g, "$1");
}

function readStorageUrlFromWrangler(): string | null {
  if (cachedWranglerStorageUrl !== undefined) {
    return cachedWranglerStorageUrl;
  }

  const candidatePaths = [
    resolve(process.cwd(), "wrangler.jsonc"),
    resolve(process.cwd(), "apps/web/wrangler.jsonc"),
  ];

  for (const filePath of candidatePaths) {
    try {
      const raw = readFileSync(filePath, "utf8");
      const parsed = JSON.parse(stripJsonc(raw)) as WranglerConfig;
      const value = parsed?.vars?.SUPABASE_STORAGE_URL;
      if (typeof value === "string" && value.trim()) {
        cachedWranglerStorageUrl = sanitizeHttpUrl(value.trim()) ?? null;
        return cachedWranglerStorageUrl;
      }
    } catch {
      // Ignore missing/unreadable wrangler.jsonc and try next candidate
    }
  }

  cachedWranglerStorageUrl = null;
  return null;
}

function readStorageBaseUrl(): string | null {
  const viteEnv = (import.meta as unknown as ImportMetaWithEnv).env;
  const fromVite =
    typeof viteEnv?.SUPABASE_STORAGE_URL === "string"
      ? viteEnv.SUPABASE_STORAGE_URL
      : "";
  const fromProcess =
    typeof process !== "undefined" &&
    typeof process.env?.SUPABASE_STORAGE_URL === "string"
      ? process.env.SUPABASE_STORAGE_URL
      : "";

  const candidate = (fromVite || fromProcess).trim();
  if (candidate) {
    return sanitizeHttpUrl(candidate) ?? null;
  }

  return readStorageUrlFromWrangler();
}

/**
 * Resolves a stored media reference against `SUPABASE_STORAGE_URL`.
 * Accepts either a full HTTP(S) URL or a safe relative storage suffix (e.g. `achievements/file.webp`).
 */
export function resolveStorageUrl(ref: string | null | undefined): string | null {
  if (typeof ref !== "string") {
    return null;
  }

  const trimmed = ref.trim();
  if (!trimmed) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return sanitizeHttpUrl(trimmed) ?? null;
  }

  if (
    trimmed.startsWith("/") ||
    trimmed.includes("..") ||
    trimmed.includes("\\")
  ) {
    return null;
  }

  const base = readStorageBaseUrl();
  if (!base) {
    return null;
  }

  const normalizedBase = base.replace(/\/+$/, "");
  const normalizedSuffix = trimmed.replace(/^\/+/, "");
  return sanitizeHttpUrl(`${normalizedBase}/${normalizedSuffix}`) ?? null;
}
