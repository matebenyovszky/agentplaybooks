import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { API_MAJOR_HEADER, API_REVISION_HEADER, apiVersionHeaders, apiVersionRefusal } from "@/lib/api-contract";
import { runWithAuditRequest } from "@/lib/audit-context";

/**
 * Origins allowed to make credentialed cross-origin API calls.
 *
 * Self-hosted deployments set `ALLOWED_ORIGINS` (comma-separated) to replace
 * the list entirely. If that is unset but `NEXT_PUBLIC_APP_URL` is a origin
 * that is not one of this project's hosted sites, only that origin is trusted
 * — otherwise a private instance would keep the public product domains on its
 * CORS allow-list. Unset APP_URL keeps the hosted list, so the public service
 * is unaffected.
 */

const HOSTED_ORIGINS: readonly string[] = [
  "https://agentplaybooks.ai",
  "https://www.agentplaybooks.ai",
  "https://apbks.com",
  "https://www.apbks.com",
  "https://apbks.online",
  "https://www.apbks.online",
];

function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    const trimmed = value.replace(/\/$/, "");
    return trimmed || null;
  }
}

export function resolveAllowedOrigins(
  configured = process.env.ALLOWED_ORIGINS,
  appUrl = process.env.NEXT_PUBLIC_APP_URL,
): string[] {
  const explicit = configured
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (explicit && explicit.length > 0) {
    return explicit;
  }

  const hosted = [...HOSTED_ORIGINS];
  const appOrigin = originOf(appUrl);
  if (appOrigin && !hosted.includes(appOrigin)) {
    return [appOrigin];
  }
  if (appOrigin) {
    return [appOrigin, ...hosted.filter((origin) => origin !== appOrigin)];
  }
  return hosted;
}

/**
 * Whether a browser origin may call this API: one of the configured origins,
 * or a localhost page while developing. The CORS policy and the MCP transport's
 * Origin check both read this, so a page that may make a credentialed call is
 * exactly a page whose MCP request is not refused as a rebinding attempt.
 */
export function isAllowedOrigin(origin: string, allowedOrigins = resolveAllowedOrigins()): boolean {
  if (allowedOrigins.includes(origin)) return true;
  if (process.env.NODE_ENV !== "development") return false;
  // The hostname, not a prefix: "http://localhost.attacker.example" is a
  // rebinding page, which is exactly what the MCP Origin check exists to stop.
  try {
    const url = new URL(origin);
    return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch {
    return false;
  }
}

/**
 * The parsed JSON request body, untyped: hono 5 returns `unknown` from
 * `c.req.json()`, and the handlers check the fields they read one by one.
 * Throws on malformed JSON, as `c.req.json()` does.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function readJson(c: Context): Promise<any> {
  return c.req.json();
}

export function createApiApp(basePath?: string) {
  const app = new Hono();
  app.use("*", cors({
    origin: (origin) => {
      const allowedOrigins = resolveAllowedOrigins();
      if (!origin) return allowedOrigins[0];
      if (isAllowedOrigin(origin, allowedOrigins)) return origin;
      return null as unknown as string;
    },
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    // X-API-Key is the alternative credential carrier for clients that reserve
    // Authorization for themselves; a browser client cannot send it unless the
    // preflight says so. Mcp-Method and Mcp-Name are the modern era's mirrored
    // request headers.
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "X-API-Key",
      "X-AgentPlaybooks-Toolset",
      API_MAJOR_HEADER,
      "MCP-Protocol-Version",
      "Mcp-Session-Id",
      "Mcp-Method",
      "Mcp-Name",
      "Last-Event-ID",
    ],
    exposeHeaders: [API_MAJOR_HEADER, API_REVISION_HEADER],
    credentials: true,
    maxAge: 86400,
  }));
  app.use("*", async (c, next) => {
    const refusal = apiVersionRefusal(c.req.raw);
    if (refusal) return refusal;
    await next();
    for (const [name, value] of Object.entries(apiVersionHeaders())) c.header(name, value);
  });
  // Database writes made while handling this request are attributed to the
  // caller the handler authenticates (see src/lib/audit-context.ts).
  app.use("*", (c, next) => runWithAuditRequest(c.req.raw, next));
  return basePath ? app.basePath(basePath) : app;
}
