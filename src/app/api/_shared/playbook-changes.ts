/**
 * The memory and canvas change feed behind `get_changes` and the listen
 * notification's change details.
 *
 * Rows come from `playbook_changes` (migration 20261218120000): one per real
 * memory or canvas write, newest id last. The cursor is that id. Two writers
 * can commit out of id order, so the cursor never moves past a change younger
 * than SETTLE_MS: such a change is returned again on the next call, and a
 * client dedupes by `id`. Content is the *current* value, attached once per
 * key or document per page, and left out when it is larger than the caller's
 * limit (a memory value is never cut, since half a JSON value is not one).
 */
import { getServiceSupabase } from "./supabase";

export type ChangeKind = "memory" | "canvas";

export type PlaybookChange = {
  id: string;
  kind: ChangeKind;
  op: "insert" | "update" | "delete";
  changed_at: string;
  actor?: string;
  key?: string;
  run_id?: string;
  slug?: string;
  sections?: string[];
  value?: unknown;
  description?: string | null;
  tags?: string[];
  section_content?: Record<string, string>;
  version?: number;
  content_omitted?: "too_large" | "deleted";
};

export type ChangePage = {
  changes: PlaybookChange[];
  cursor: string;
  has_more: boolean;
};

const SETTLE_MS = 2_000;
export const CHANGES_DEFAULT_LIMIT = 50;
export const CHANGES_MAX_LIMIT = 200;
export const CHANGES_DEFAULT_MAX_CHARS = 4_000;
export const CHANGES_MAX_CHARS = 50_000;

type ChangeRow = {
  id: number | string;
  kind: ChangeKind;
  op: PlaybookChange["op"];
  ref: string;
  sections: string[] | null;
  actor_type: string | null;
  actor_id: string | null;
  changed_at: string;
};

export function parseChangeCursor(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const text = String(value);
  if (!/^\d{1,18}$/.test(text)) throw new Error("since must be a cursor returned by get_changes");
  return Number(text);
}

function boundedInteger(value: unknown, fallback: number, min: number, max: number, name: string): number {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer from ${min} to ${max}`);
  }
  return value;
}

function toChange(row: ChangeRow): PlaybookChange {
  const change: PlaybookChange = {
    id: String(row.id),
    kind: row.kind,
    op: row.op,
    changed_at: row.changed_at,
  };
  if (row.actor_type) change.actor = row.actor_id ? `${row.actor_type}:${row.actor_id}` : row.actor_type;
  if (row.kind === "memory") {
    change.key = row.ref;
  } else {
    const slash = row.ref.indexOf("/");
    change.run_id = row.ref.slice(0, slash);
    change.slug = row.ref.slice(slash + 1);
    if (row.sections?.length) change.sections = row.sections;
  }
  return change;
}

/** The cursor a page hands back: past every settled change, never past an unsettled one. */
function nextCursor(rows: ChangeRow[], since: number | null, now: number): number {
  let cursor = since ?? (rows.length ? Number(rows[0].id) - 1 : 0);
  for (const row of rows) {
    if (now - Date.parse(row.changed_at) < SETTLE_MS) break;
    cursor = Number(row.id);
  }
  return cursor;
}

async function attachContent(playbookId: string, changes: PlaybookChange[], maxChars: number) {
  const supabase = getServiceSupabase();
  // Content once per key or document: on its last change in this page.
  const last = new Map<string, PlaybookChange>();
  for (const change of changes) {
    last.set(change.kind === "memory" ? `m:${change.key}` : `c:${change.run_id}/${change.slug}`, change);
  }
  const memoryKeys = [...last.values()].filter((c) => c.kind === "memory" && c.op !== "delete").map((c) => c.key!);
  const canvasRuns = [...new Set([...last.values()].filter((c) => c.kind === "canvas" && c.op !== "delete").map((c) => c.run_id!))];

  const memories = new Map<string, { value: unknown; description: string | null; tags: string[] | null }>();
  if (memoryKeys.length) {
    const { data } = await supabase
      .from("memories")
      .select("key, value, description, tags")
      .eq("playbook_id", playbookId)
      .in("key", memoryKeys);
    for (const row of (data ?? []) as Array<{ key: string; value: unknown; description: string | null; tags: string[] | null }>) {
      memories.set(row.key, row);
    }
  }
  const documents = new Map<string, { sections: Array<{ id: string; content?: string }>; version: number }>();
  if (canvasRuns.length) {
    const { data } = await supabase
      .from("canvas")
      .select("run_id, slug, sections, version")
      .eq("playbook_id", playbookId)
      .in("run_id", canvasRuns);
    for (const row of (data ?? []) as Array<{ run_id: string; slug: string; sections: unknown; version: number }>) {
      documents.set(`${row.run_id}/${row.slug}`, {
        sections: Array.isArray(row.sections) ? row.sections as Array<{ id: string; content?: string }> : [],
        version: row.version,
      });
    }
  }

  for (const change of last.values()) {
    if (change.op === "delete") continue;
    if (change.kind === "memory") {
      const memory = memories.get(change.key!);
      if (!memory) { change.content_omitted = "deleted"; continue; }
      const size = JSON.stringify(memory.value ?? null).length;
      if (size > maxChars) { change.content_omitted = "too_large"; continue; }
      change.value = memory.value;
      change.description = memory.description;
      if (memory.tags?.length) change.tags = memory.tags;
    } else {
      const document = documents.get(`${change.run_id}/${change.slug}`);
      if (!document) { change.content_omitted = "deleted"; continue; }
      change.version = document.version;
      const wanted = new Set(change.sections ?? []);
      const content: Record<string, string> = {};
      let used = 0;
      for (const section of document.sections) {
        if (!wanted.has(section.id)) continue;
        const text = section.content ?? "";
        if (used + text.length > maxChars) { change.content_omitted = "too_large"; break; }
        content[section.id] = text;
        used += text.length;
      }
      if (Object.keys(content).length) change.section_content = content;
    }
  }
}

export async function readPlaybookChanges(
  playbookId: string,
  args: Record<string, unknown>,
  allowed: { memory: boolean; canvas: boolean },
  now = Date.now(),
): Promise<ChangePage> {
  const since = parseChangeCursor(args.since);
  const limit = boundedInteger(args.limit, CHANGES_DEFAULT_LIMIT, 1, CHANGES_MAX_LIMIT, "limit");
  const maxChars = boundedInteger(args.max_chars, CHANGES_DEFAULT_MAX_CHARS, 0, CHANGES_MAX_CHARS, "max_chars");
  const includeContent = args.include_content !== false;
  const requested = Array.isArray(args.kinds) && args.kinds.length ? args.kinds : ["memory", "canvas"];
  for (const kind of requested) {
    if (kind !== "memory" && kind !== "canvas") throw new Error("kinds may contain only memory and canvas");
  }
  const kinds = (requested as ChangeKind[]).filter((kind) => allowed[kind]);
  if (!kinds.length) return { changes: [], cursor: String(since ?? 0), has_more: false };

  let query = getServiceSupabase()
    .from("playbook_changes")
    .select("id, kind, op, ref, sections, actor_type, actor_id, changed_at")
    .eq("playbook_id", playbookId)
    .in("kind", kinds);
  let rows: ChangeRow[];
  if (since === null) {
    // No cursor yet: the most recent changes, oldest first, so a joining agent
    // sees what just happened and gets a cursor to continue from.
    const { data, error } = await query.order("id", { ascending: false }).limit(limit);
    if (error) throw new Error("Change history is not available on this server yet");
    rows = ((data ?? []) as ChangeRow[]).reverse();
    const cursor = nextCursor(rows, null, now);
    const changes = rows.map(toChange);
    if (includeContent) await attachContent(playbookId, changes, maxChars);
    return { changes, cursor: String(cursor), has_more: false };
  }
  query = query.gt("id", since);
  const { data, error } = await query.order("id", { ascending: true }).limit(limit + 1);
  if (error) throw new Error("Change history is not available on this server yet");
  rows = (data ?? []) as ChangeRow[];
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);
  const changes = rows.map(toChange);
  if (includeContent) await attachContent(playbookId, changes, maxChars);
  return { changes, cursor: String(nextCursor(rows, since, now)), has_more: hasMore };
}
