/**
 * Security utilities for input sanitization and XSS prevention.
 */

const DANGEROUS_SCHEMES = ["javascript:", "data:", "vbscript:", "file:", "blob:"];
const HTTP_PROTOCOLS = ["http:", "https:"];
const EMAIL_ADDRESS_RE = /^[^\s@/?#&<>]+@[^\s@/?#&<>]+\.[^\s@/?#&<>]+$/;

function stripUnsafeChars(url: string): string {
  return url.trim().replace(/[\u0000-\u001F\u007F-\u009F]/g, "");
}

function normalizeForCheck(url: string): string {
  return stripUnsafeChars(url).replace(/\s+/g, "");
}

function isRelativeSafePath(normalized: string): boolean {
  if (
    normalized.startsWith("//") ||
    normalized.startsWith("/\\") ||
    normalized.startsWith("\\")
  ) {
    return false;
  }

  return (
    normalized.startsWith("/") ||
    normalized.startsWith("./") ||
    normalized.startsWith("../") ||
    normalized.startsWith("#")
  );
}

/**
 * Checks URLs for HTTP(S), safe local paths, and explicit mailto links.
 * Portfolio links and media should use sanitizeHttpUrl; mailto is accepted
 * here only for the explicit email-link use cases.
 */
export function isSafeUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }

  const sanitized = normalizeForCheck(url);
  if (!sanitized) {
    return false;
  }

  const lower = sanitized.toLowerCase();

  for (const scheme of DANGEROUS_SCHEMES) {
    if (lower.startsWith(scheme)) {
      return false;
    }
  }

  if (
    sanitized.startsWith("//") ||
    sanitized.startsWith("/\\") ||
    sanitized.startsWith("\\")
  ) {
    return false;
  }

  if (isRelativeSafePath(sanitized)) {
    return true;
  }

  try {
    const parsed = new URL(sanitized);
    if (HTTP_PROTOCOLS.includes(parsed.protocol)) {
      return (
        (lower.startsWith("https://") || lower.startsWith("http://")) &&
        Boolean(parsed.hostname)
      );
    }

    if (parsed.protocol === "mailto:") {
      return EMAIL_ADDRESS_RE.test(parsed.pathname);
    }

    return false;
  } catch {
    return !sanitized.includes(":");
  }
}

/**
 * Sanitizes a URL for use in href or src attributes.
 * Returns the sanitized URL if safe, or undefined if unsafe.
 */
export function sanitizeUrl(url: string | null | undefined): string | undefined {
  if (!url || !isSafeUrl(url)) {
    return undefined;
  }
  return stripUnsafeChars(url);
}

/** Validates a mailto target and optional encoded message fields. */
export function sanitizeMailtoUrl(email: string | null | undefined): string | undefined {
  if (!email || typeof email !== "string") return undefined;
  const cleanEmail = normalizeForCheck(email);
  if (!EMAIL_ADDRESS_RE.test(cleanEmail)) return undefined;
  return `mailto:${cleanEmail}`;
}

/**
 * Sanitizes an HTTP/HTTPS URL or safe relative path (rejects mailto:, tel:, javascript:, data:, vbscript:, and protocol-relative bypasses).
 */
export function sanitizeHttpUrl(url: string | null | undefined): string | undefined {
  if (!url || typeof url !== "string") {
    return undefined;
  }

  const normalized = normalizeForCheck(url);
  if (!normalized) {
    return undefined;
  }

  const lower = normalized.toLowerCase();
  for (const scheme of DANGEROUS_SCHEMES) {
    if (lower.startsWith(scheme)) {
      return undefined;
    }
  }

  if (isRelativeSafePath(normalized)) {
    return stripUnsafeChars(url);
  }

  try {
    const parsed = new URL(normalized);
    if (
      HTTP_PROTOCOLS.includes(parsed.protocol) &&
      (lower.startsWith("https://") || lower.startsWith("http://")) &&
      Boolean(parsed.hostname)
    ) {
      return stripUnsafeChars(url);
    }
  } catch {
    if (!normalized.includes(":")) {
      return stripUnsafeChars(url);
    }
  }

  return undefined;
}

/**
 * Validates and builds a safe mailto: URL with encoded subject and body query parameters.
 */
export function buildSafeMailtoUrl(
  targetEmail: string | null | undefined,
  subject?: string,
  body?: string
): string | undefined {
  if (!targetEmail || typeof targetEmail !== "string") {
    return undefined;
  }

  const cleanTarget = normalizeForCheck(targetEmail);
  if (!EMAIL_ADDRESS_RE.test(cleanTarget)) {
    return undefined;
  }

  const params: string[] = [];
  if (subject) {
    params.push(`subject=${encodeURIComponent(stripUnsafeChars(subject))}`);
  }
  if (body) {
    params.push(`body=${encodeURIComponent(body.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, ""))}`);
  }

  const candidate =
    params.length > 0 ? `mailto:${cleanTarget}?${params.join("&")}` : `mailto:${cleanTarget}`;
  return sanitizeUrl(candidate);
}
