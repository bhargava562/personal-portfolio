import { sanitizeHttpUrl } from "./security";

function readStorageBaseUrl(): string | null {
  const fromVite =
    typeof import.meta !== "undefined" &&
    typeof import.meta.env !== "undefined" &&
    typeof import.meta.env.SUPABASE_STORAGE_URL === "string"
      ? import.meta.env.SUPABASE_STORAGE_URL
      : "";
  const fromProcess =
    typeof process !== "undefined" &&
    typeof process.env?.SUPABASE_STORAGE_URL === "string"
      ? process.env.SUPABASE_STORAGE_URL
      : "";

  const candidate = (fromVite || fromProcess).trim();
  if (!candidate) {
    return null;
  }

  return sanitizeHttpUrl(candidate) ?? null;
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
