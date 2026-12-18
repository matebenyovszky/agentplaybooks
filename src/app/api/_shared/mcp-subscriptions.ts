/**
 * `subscriptions/listen` (MCP 2026-07-28 / SEP-2575).
 *
 * The spec replaced GET-SSE and `resources/subscribe` with one long-lived POST
 * whose response stream carries opted-in change notifications. This module is
 * the protocol + a runtime seam:
 *
 * - **poll** (default on Cloudflare Workers): the listen request itself
 *   fingerprints tools/resources and re-reads them until the Worker budget
 *   is spent, then closes gracefully. No cross-isolate fan-out.
 * - **in-process** (self-hosted Node): same poll, woken early by `mcpChangeBus`
 *   when a mutation in this process emits. Still no cross-replica fan-out.
 * - **durable-object**: not wired. Cross-request push on Workers needs a
 *   Durable Object (or equivalent) to hold the SSE socket and receive
 *   mutations from other isolates. That is a paid binding; decided against
 *   for now (poll-only). Who may listen and what a poll reads live in
 *   mcp-listen-access.ts.
 *
 * Request-scoped notifications (`progress`, `message`) are not delivered
 * here; they belong on the originating request's stream.
 */

export const SUBSCRIPTION_ID_META = "io.modelcontextprotocol/subscriptionId";

export type SubscriptionFilter = {
  toolsListChanged?: boolean;
  promptsListChanged?: boolean;
  resourcesListChanged?: boolean;
  resourceSubscriptions?: string[];
};

export type ServerListenCapabilities = {
  toolsListChanged?: boolean;
  promptsListChanged?: boolean;
  resourcesListChanged?: boolean;
  resourceSubscribe?: boolean;
};

export type ListenSnapshot = {
  toolsList?: string;
  promptsList?: string;
  resourcesList?: string;
  resources?: Record<string, string>;
  /**
   * What changed in a resource since the previous snapshot, sent with its
   * `notifications/resources/updated` under CHANGES_META. Optional: the spec
   * notification is complete without it.
   */
  details?: Record<string, unknown>;
};

/** Our own `_meta` key for change details on `notifications/resources/updated`. */
export const CHANGES_META = "ai.agentplaybooks/changes";

export type McpChangeDetail = {
  tools?: boolean;
  prompts?: boolean;
  resources?: boolean;
  uri?: string;
};

const encoder = new TextEncoder();

/** In-process wake-ups. Isolate-local on Workers; process-wide on Node. */
export const mcpChangeBus = new EventTarget();

export function emitMcpChange(detail: McpChangeDetail): void {
  mcpChangeBus.dispatchEvent(new CustomEvent("mcp-change", { detail }));
}

export function isCloudflareWorker(): boolean {
  const cachesDefault = (globalThis as { caches?: { default?: unknown } }).caches?.default;
  if (cachesDefault) return true;
  if (typeof navigator !== "undefined" && /Cloudflare/i.test(navigator.userAgent ?? "")) return true;
  return process.env.NEXT_RUNTIME === "edge";
}

/**
 * Which backend the listen loop uses. `durable-object` is accepted so an
 * operator can set the env now, but it falls back to poll until a DO is
 * actually bound.
 */
export function subscriptionBackend(): "poll" | "in-process" | "durable-object" {
  const configured = process.env.MCP_SUBSCRIBE_BACKEND;
  if (configured === "poll" || configured === "in-process" || configured === "durable-object") return configured;
  return isCloudflareWorker() ? "poll" : "in-process";
}

export function listenBudgetMs(): number {
  const configured = Number(process.env.MCP_LISTEN_MAX_MS);
  if (Number.isFinite(configured) && configured > 0) return Math.min(Math.max(configured, 20), 300_000);
  // Cloudflare Workers HTTP is typically 30s wall clock. Leave room to write
  // the graceful `subscriptions/listen` result before the isolate is killed.
  return isCloudflareWorker() ? 20_000 : 55_000;
}

export function listenIntervalMs(): number {
  const configured = Number(process.env.MCP_LISTEN_INTERVAL_MS);
  if (Number.isFinite(configured) && configured > 0) return Math.min(Math.max(configured, 10), 15_000);
  return isCloudflareWorker() ? 2_000 : 1_000;
}

export function parseSubscriptionFilter(params: unknown): { filter: SubscriptionFilter } | { error: string } {
  if (!params || typeof params !== "object" || Array.isArray(params)) {
    return { error: "notifications is required" };
  }
  const notifications = (params as { notifications?: unknown }).notifications;
  if (!notifications || typeof notifications !== "object" || Array.isArray(notifications)) {
    return { error: "notifications is required" };
  }
  const raw = notifications as Record<string, unknown>;
  const filter: SubscriptionFilter = {};
  if (raw.toolsListChanged === true) filter.toolsListChanged = true;
  if (raw.promptsListChanged === true) filter.promptsListChanged = true;
  if (raw.resourcesListChanged === true) filter.resourcesListChanged = true;
  if (Array.isArray(raw.resourceSubscriptions)) {
    const uris = raw.resourceSubscriptions.filter((uri): uri is string => typeof uri === "string" && uri.length > 0);
    if (uris.length) filter.resourceSubscriptions = [...new Set(uris)].slice(0, 32);
  }
  return { filter };
}

/**
 * The subset this server will honour. Types the client did not ask for, and
 * types we do not advertise, are omitted — the spec forbids sending them and
 * the ack must reflect that.
 */
export function honorSubscriptionFilter(
  requested: SubscriptionFilter,
  capabilities: ServerListenCapabilities,
  watchableUris?: (uri: string) => boolean,
): SubscriptionFilter {
  const honored: SubscriptionFilter = {};
  if (requested.toolsListChanged && capabilities.toolsListChanged) honored.toolsListChanged = true;
  if (requested.promptsListChanged && capabilities.promptsListChanged) honored.promptsListChanged = true;
  if (requested.resourcesListChanged && capabilities.resourcesListChanged) honored.resourcesListChanged = true;
  if (requested.resourceSubscriptions && capabilities.resourceSubscribe) {
    const uris = requested.resourceSubscriptions.filter((uri) => !watchableUris || watchableUris(uri));
    if (uris.length) honored.resourceSubscriptions = uris;
  }
  return honored;
}

export function encodeSse(message: unknown): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(message)}\r\n\r\n`);
}

export function encodeSseComment(comment = "keepalive"): Uint8Array {
  return encoder.encode(`: ${comment}\r\n\r\n`);
}

export function parseSseJson(text: string): unknown[] {
  const messages: unknown[] = [];
  for (const event of text.split(/\r?\n\r?\n/)) {
    const data = event.split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("\n");
    if (!data || data === "[DONE]") continue;
    try { messages.push(JSON.parse(data)); } catch { /* skip keepalives and junk */ }
  }
  return messages;
}

export function acknowledgedNotification(subscriptionId: string | number, notifications: SubscriptionFilter) {
  return {
    jsonrpc: "2.0" as const,
    method: "notifications/subscriptions/acknowledged",
    params: {
      _meta: { [SUBSCRIPTION_ID_META]: subscriptionId },
      notifications,
    },
  };
}

export function listenCompleteResult(subscriptionId: string | number) {
  return {
    jsonrpc: "2.0" as const,
    id: subscriptionId,
    result: {
      resultType: "complete" as const,
      _meta: { [SUBSCRIPTION_ID_META]: subscriptionId },
    },
  };
}

function taggedNotification(
  subscriptionId: string | number,
  method: string,
  extra: Record<string, unknown> = {},
  meta: Record<string, unknown> = {},
) {
  return {
    jsonrpc: "2.0" as const,
    method,
    params: {
      _meta: { [SUBSCRIPTION_ID_META]: subscriptionId, ...meta },
      ...extra,
    },
  };
}

export function diffListenSnapshots(
  subscriptionId: string | number,
  honored: SubscriptionFilter,
  previous: ListenSnapshot,
  next: ListenSnapshot,
): unknown[] {
  const events: unknown[] = [];
  if (honored.toolsListChanged && previous.toolsList !== undefined && next.toolsList !== undefined
    && previous.toolsList !== next.toolsList) {
    events.push(taggedNotification(subscriptionId, "notifications/tools/list_changed"));
  }
  if (honored.promptsListChanged && previous.promptsList !== undefined && next.promptsList !== undefined
    && previous.promptsList !== next.promptsList) {
    events.push(taggedNotification(subscriptionId, "notifications/prompts/list_changed"));
  }
  if (honored.resourcesListChanged && previous.resourcesList !== undefined && next.resourcesList !== undefined
    && previous.resourcesList !== next.resourcesList) {
    events.push(taggedNotification(subscriptionId, "notifications/resources/list_changed"));
  }
  if (honored.resourceSubscriptions) {
    for (const uri of honored.resourceSubscriptions) {
      const before = previous.resources?.[uri];
      const after = next.resources?.[uri];
      if (before !== undefined && after !== undefined && before !== after) {
        const details = next.details?.[uri];
        events.push(taggedNotification(
          subscriptionId,
          "notifications/resources/updated",
          { uri },
          details === undefined ? {} : { [CHANGES_META]: details },
        ));
      }
    }
  }
  return events;
}

export async function waitMs(ms: number, signal?: AbortSignal, wakeOnChange = false): Promise<void> {
  if (ms <= 0 || signal?.aborted) return;
  await new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      mcpChangeBus.removeEventListener("mcp-change", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
    if (wakeOnChange) mcpChangeBus.addEventListener("mcp-change", done);
  });
}

export type ListenLoopOptions = {
  id: string | number;
  honored: SubscriptionFilter;
  snapshot: () => Promise<ListenSnapshot>;
  signal?: AbortSignal;
  maxMs?: number;
  intervalMs?: number;
  now?: () => number;
  wait?: (ms: number, signal?: AbortSignal) => Promise<void>;
  keepaliveMs?: number;
};

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=UTF-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

/**
 * Open the listen stream: ack first, then diffs, then a graceful complete.
 * Closing the HTTP stream is cancellation; we also stop on `signal`.
 */
export function listenSseResponse(options: ListenLoopOptions): Response {
  const maxMs = options.maxMs ?? listenBudgetMs();
  const intervalMs = options.intervalMs ?? listenIntervalMs();
  const keepaliveMs = options.keepaliveMs ?? Math.max(intervalMs, 8_000);
  const now = options.now ?? Date.now;
  const wait = options.wait ?? ((ms, signal) => waitMs(ms, signal, subscriptionBackend() !== "poll"));
  const started = now();
  let lastKeepalive = started;
  const local = new AbortController();
  const signal = options.signal ? AbortSignal.any([options.signal, local.signal]) : local.signal;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (chunk: Uint8Array) => {
        try { controller.enqueue(chunk); } catch { /* client gone */ }
      };
      try {
        write(encodeSse(acknowledgedNotification(options.id, options.honored)));
        let previous = await options.snapshot();
        while (!signal.aborted && now() - started < maxMs) {
          await wait(intervalMs, signal);
          if (signal.aborted) break;
          const next = await options.snapshot();
          for (const event of diffListenSnapshots(options.id, options.honored, previous, next)) {
            write(encodeSse(event));
          }
          previous = next;
          if (now() - lastKeepalive >= keepaliveMs) {
            write(encodeSseComment());
            lastKeepalive = now();
          }
        }
        if (!signal.aborted) write(encodeSse(listenCompleteResult(options.id)));
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
    cancel() {
      // Streamable HTTP: closing SSE is cancellation of this listen.
      local.abort();
    },
  });

  return new Response(stream, { status: 200, headers: SSE_HEADERS });
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
