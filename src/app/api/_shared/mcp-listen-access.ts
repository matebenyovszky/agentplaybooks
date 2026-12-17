/**
 * Who may open `subscriptions/listen`, and the cheap per-playbook change
 * counters a listen stream polls.
 *
 * A listen stream keeps polling the database for as long as a client stays
 * connected, so it is not free to serve. `MCP_LISTEN` decides who gets it:
 *
 * - `on`: every signed-in caller (default for self-hosted Node / Docker)
 * - `entitled`: only accounts with `account_entitlements.live_notifications`
 *   (default on Cloudflare Workers, i.e. the hosted service)
 * - `off`: nobody
 *
 * Anonymous callers never get it. When listen is not allowed the server does
 * not advertise `listChanged` / `subscribe` in `server/discover` and answers
 * `subscriptions/listen` with method-not-found, so a client falls back to
 * re-listing, as the spec intends.
 */
import { getServiceSupabase } from "./supabase";
import { isCloudflareWorker } from "./mcp-subscriptions";

export type ListenMode = "on" | "entitled" | "off";

export function listenMode(): ListenMode {
  const configured = process.env.MCP_LISTEN?.trim().toLowerCase();
  if (configured === "on" || configured === "entitled" || configured === "off") return configured;
  return isCloudflareWorker() ? "entitled" : "on";
}

const ENTITLEMENT_TTL_MS = 60_000;
const ENTITLEMENT_CACHE_MAX = 1_000;
const entitlementCache = new Map<string, { allowed: boolean; expires: number }>();

/** Test seam. */
export function clearListenEntitlementCache(): void {
  entitlementCache.clear();
}

async function hasLiveNotifications(accountId: string): Promise<boolean> {
  const cached = entitlementCache.get(accountId);
  if (cached && cached.expires > Date.now()) return cached.allowed;
  let allowed = false;
  try {
    const { data, error } = await getServiceSupabase()
      .from("account_entitlements")
      .select("live_notifications")
      .eq("user_id", accountId)
      .maybeSingle();
    allowed = !error && (data as { live_notifications?: unknown } | null)?.live_notifications === true;
  } catch {
    allowed = false;
  }
  if (entitlementCache.size >= ENTITLEMENT_CACHE_MAX) entitlementCache.clear();
  entitlementCache.set(accountId, { allowed, expires: Date.now() + ENTITLEMENT_TTL_MS });
  return allowed;
}

/**
 * @param anonymous the caller presented no credential that grants access
 * @param accountId the account that pays for the stream: the playbook's owner
 *   on a playbook endpoint, the caller on the account endpoint
 */
export async function listenAllowed(options: { anonymous: boolean; accountId?: string | null }): Promise<boolean> {
  if (options.anonymous) return false;
  const mode = listenMode();
  if (mode === "off") return false;
  if (mode === "on") return true;
  return options.accountId ? hasLiveNotifications(options.accountId) : false;
}

export type PlaybookRevisions = {
  guide: number;
  tools: number;
  skills: number;
  memory: number;
  canvas: number;
};

const ZERO_REVISIONS: PlaybookRevisions = { guide: 0, tools: 0, skills: 0, memory: 0, canvas: 0 };

/**
 * One primary-key read. `null` means the counters are unavailable (the
 * migration is not applied yet, or the read failed) and the caller should
 * fall back to a full fingerprint.
 */
export async function readPlaybookRevisions(playbookId: string): Promise<PlaybookRevisions | null> {
  try {
    const { data, error } = await getServiceSupabase()
      .from("playbook_change_revisions")
      .select("guide, tools, skills, memory, canvas")
      .eq("playbook_id", playbookId)
      .maybeSingle();
    if (error) return null;
    if (!data) return { ...ZERO_REVISIONS };
    const row = data as Record<string, unknown>;
    return {
      guide: Number(row.guide ?? 0),
      tools: Number(row.tools ?? 0),
      skills: Number(row.skills ?? 0),
      memory: Number(row.memory ?? 0),
      canvas: Number(row.canvas ?? 0),
    };
  } catch {
    return null;
  }
}

/**
 * Upstream (federated) tool lists live outside our database, so the counters
 * cannot see them change. Re-fingerprint those at most this often.
 */
export function federatedRecheckMs(): number {
  const configured = Number(process.env.MCP_LISTEN_FEDERATED_RECHECK_MS);
  if (Number.isFinite(configured) && configured > 0) return Math.min(Math.max(configured, 10), 600_000);
  return 30_000;
}
