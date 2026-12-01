import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import {
  SupabaseSnapshotAdapter,
  type SnapshotCacheStore,
} from "@portfolio/data-access";
import { executePortfolioSync } from "./services/sync.service";

export type ApiBindings = CloudflareBindings & {
  SYNC_SECRET?: string;
  PORTFOLIO_DOMAIN?: string;
  SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
};

const ALLOWED_ORIGINS = [
  "http://localhost:4321",
  "https://bhargava.dev",
  "https://bhargavaa.dev",
  "https://portfolio.workers.dev",
  "https://portfolio-web.pages.dev",
];

function isOriginAllowed(
  origin: string,
  allowedOrigins: string[],
  configuredDomain?: string
): boolean {
  if (allowedOrigins.includes(origin)) return true;
  if (!configuredDomain) return false;
  try {
    const url = new URL(origin);
    const trimmedDomain = configuredDomain.trim();
    const configuredOrigin = new URL(
      /^https?:\/\//i.test(trimmedDomain) ? trimmedDomain : `https://${trimmedDomain}`
    ).origin;
    return url.origin === configuredOrigin;
  } catch {
    return false;
  }
}

async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const aHash = await crypto.subtle.digest("SHA-256", enc.encode(a));
  const bHash = await crypto.subtle.digest("SHA-256", enc.encode(b));
  const aView = new Uint8Array(aHash);
  const bView = new Uint8Array(bHash);
  let diff = 0;
  for (let i = 0; i < aView.length; i++) {
    diff |= aView[i]! ^ bView[i]!;
  }
  return diff === 0;
}

const app = new Hono<{ Bindings: ApiBindings }>();

// 1. Global Secure Headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy)
app.use(
  "*",
  secureHeaders({
    xContentTypeOptions: "nosniff",
    xFrameOptions: "DENY",
    referrerPolicy: "strict-origin-when-cross-origin",
    strictTransportSecurity: "max-age=31536000; includeSubDomains; preload",
    permissionsPolicy: {
      camera: [],
      microphone: [],
      geolocation: [],
      payment: [],
    },
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
    },
  })
);

// 2. Global CORS with explicit origin allowlist
app.use(
  "*",
  cors({
    origin: (origin, c) => {
      if (!origin) return undefined;
      return isOriginAllowed(origin, ALLOWED_ORIGINS, c.env.PORTFOLIO_DOMAIN)
        ? origin
        : undefined;
    },
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Sync-Secret"],
  })
);

// 3. Global CSRF protection with strict origin checking (authenticated webhook calls carry secret headers)
const csrfMiddleware = csrf({
  origin: (origin, c) => {
    const requestOrigin = new URL(c.req.url).origin;
    return (
      origin === requestOrigin ||
      isOriginAllowed(origin, ALLOWED_ORIGINS, c.env.PORTFOLIO_DOMAIN)
    );
  },
});

app.use("*", async (c, next) => {
  const isSyncPath =
    c.req.path === "/sync" || c.req.path === "/api/sync/portfolio";
  const hasSyncAuth = Boolean(
    c.req.header("authorization") || c.req.header("x-sync-secret")
  );
  if (isSyncPath && hasSyncAuth) {
    await next();
    return;
  }
  return csrfMiddleware(c, next);
});

// 4. Request body size limit on state-changing routes (64 KB)
app.on(
  ["POST", "PUT", "PATCH", "DELETE"],
  "*",
  bodyLimit({
    maxSize: 64 * 1024,
    onError: (c) =>
      c.json(
        {
          error: "PayloadTooLarge",
          message: "Request body exceeds maximum allowed size",
        },
        413
      ),
  })
);

// 5. Global sanitized error & not-found handlers (never leak stack traces or internal details)
app.onError((err, c) => {
  const status = err instanceof HTTPException ? err.status : 500;
  return c.json(
    {
      error: status === 500 ? "InternalServerError" : "RequestRejected",
      message:
        status === 500
          ? "An unexpected error occurred"
          : "Request could not be processed",
    },
    status
  );
});

app.notFound((c) => {
  return c.json(
    {
      error: "NotFound",
      message: "Resource not found",
    },
    404
  );
});

app.get("/", (c) => {
  return c.json({
    status: "ok",
    service: "portfolio-api",
    message: "Hello World from Hono on Cloudflare Workers!",
  });
});

app.get("/health", (c) => {
  return c.json({
    status: "healthy",
  });
});

async function handleSyncRequest(
  c: Context<{ Bindings: ApiBindings }>
): Promise<Response> {
  const expectedSecret = c.env.SYNC_SECRET;
  if (!expectedSecret) {
    return c.json(
      {
        error: "ServiceUnavailable",
        message: "Sync authentication is not configured",
      },
      503
    );
  }

  // Protect sync endpoints with constant-time SYNC_SECRET comparison
  const authHeader = c.req.header("authorization");
  const syncSecretHeader = c.req.header("x-sync-secret");
  let providedToken: string | undefined;

  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    providedToken = authHeader.slice(7).trim();
  } else if (syncSecretHeader) {
    providedToken = syncSecretHeader.trim();
  }

  const isAuthorized =
    Boolean(providedToken) &&
    (await timingSafeEqual(providedToken!, expectedSecret));

  if (!isAuthorized) {
    return c.json(
      {
        error: "Unauthorized",
        message: "Invalid or missing sync authentication secret",
      },
      401
    );
  }

  const supabaseUrl = c.env.SUPABASE_URL;
  const supabaseKey = c.env.SUPABASE_SECRET_KEY;
  const kv = c.env.PORTFOLIO_KV;

  if (!supabaseUrl || !supabaseKey || !kv) {
    return c.json(
      {
        error: "ServiceUnavailable",
        message: "Sync storage or database bindings are not configured",
      },
      503
    );
  }

  const source = new SupabaseSnapshotAdapter({
    supabaseUrl,
    supabaseKey,
  });

  const kvCacheStore: SnapshotCacheStore = {
    async writeSnapshot(json: string): Promise<void> {
      await kv.put("portfolio:snapshot", json);
    },
  };

  try {
    const result = await executePortfolioSync(source, kvCacheStore);
    return c.json(result, 200);
  } catch {
    return c.json(
      {
        error: "SyncFailed",
        message: "Portfolio snapshot sync failed",
      },
      500
    );
  }
}

app.post("/sync", handleSyncRequest);
app.post("/api/sync/portfolio", handleSyncRequest);

export default app;
