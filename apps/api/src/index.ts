import { Hono, type Context } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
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
  SUPABASE_SERVICE_ROLE_KEY?: string;
};

const ALLOWED_ORIGINS = [
  "http://localhost:4321",
  "https://bhargava.dev",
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
    const host = configuredDomain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    return url.hostname === host || url.hostname.endsWith(`.${host}`);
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

// 1. Global Secure Headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy)
app.use(
  "*",
  secureHeaders({
    xContentTypeOptions: "nosniff",
    xFrameOptions: "DENY",
    referrerPolicy: "strict-origin-when-cross-origin",
    strictTransportSecurity: "max-age=31536000; includeSubDomains; preload",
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

// 2. Global CORS with robust origin validation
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

// 3. Global CSRF protection with strict origin checking (exempting server-to-server webhook sync)
app.use(
  "*",
  csrf({
    origin: (origin, c) => {
      // Server-to-server webhook paths are authenticated via secret token
      if (c.req.path === "/sync" || c.req.path === "/api/sync/portfolio") {
        return true;
      }
      if (!origin) return true;
      const requestOrigin = new URL(c.req.url).origin;
      return (
        origin === requestOrigin ||
        isOriginAllowed(origin, ALLOWED_ORIGINS, c.env.PORTFOLIO_DOMAIN)
      );
    },
  })
);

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
  const supabaseKey =
    c.env.SUPABASE_SECRET_KEY || c.env.SUPABASE_SERVICE_ROLE_KEY;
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
