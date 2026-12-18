import { beforeEach, describe, expect, it, vi } from "vitest";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import { readPlaybookChanges } from "@/app/api/_shared/playbook-changes";
import { CHANGES_META, diffListenSnapshots } from "@/app/api/_shared/mcp-subscriptions";

vi.mock("@/app/api/_shared/supabase", () => ({ getSupabase: vi.fn(), getServiceSupabase: vi.fn() }));

const NOW = Date.parse("2026-12-18T12:00:00.000Z");
const settled = "2026-12-18T11:59:50.000Z";
const fresh = "2026-12-18T11:59:59.500Z";
const RUN = "00000000-0000-4000-8000-0000000000f1";

type Filter = { column: string; op: string; value: unknown };
let tables: Record<string, Array<Record<string, unknown>>> = {};
let queries: Array<{ table: string; filters: Filter[] }> = [];

function query(table: string) {
  const filters: Filter[] = [];
  let ascending = true;
  let limit = Infinity;
  queries.push({ table, filters });
  const builder = {
    select() { return builder; },
    eq(column: string, value: unknown) { filters.push({ column, op: "eq", value }); return builder; },
    in(column: string, value: unknown[]) { filters.push({ column, op: "in", value }); return builder; },
    gt(column: string, value: unknown) { filters.push({ column, op: "gt", value }); return builder; },
    order(_column: string, options: { ascending: boolean }) { ascending = options.ascending; return builder; },
    limit(count: number) { limit = count; return builder; },
    then(resolve: (value: unknown) => void) {
      let rows = (tables[table] ?? []).filter((row) => filters.every((filter) => {
        const value = row[filter.column];
        if (filter.op === "eq") return value === filter.value;
        if (filter.op === "in") return (filter.value as unknown[]).includes(value);
        return Number(value) > Number(filter.value);
      }));
      if ("id" in (rows[0] ?? {})) rows = [...rows].sort((a, b) => (Number(a.id) - Number(b.id)) * (ascending ? 1 : -1));
      resolve({ data: rows.slice(0, limit), error: null });
    },
  };
  return builder;
}

const change = (id: number, kind: string, op: string, ref: string, at = settled, sections: string[] | null = null) =>
  ({ id, playbook_id: "pb", kind, op, ref, sections, actor_type: "api_key", actor_id: `agent-${id}`, changed_at: at });

beforeEach(() => {
  queries = [];
  tables = {
    playbook_changes: [
      change(1, "memory", "insert", "plan"),
      change(2, "memory", "update", "plan"),
      change(3, "canvas", "update", `${RUN}/notes`, settled, ["risks"]),
      change(4, "memory", "insert", "big"),
      change(5, "memory", "delete", "gone"),
    ],
    memories: [
      { playbook_id: "pb", key: "plan", value: { step: 2 }, description: "The plan", tags: ["team"] },
      { playbook_id: "pb", key: "big", value: { text: "x".repeat(5_000) }, description: null, tags: [] },
    ],
    canvas: [
      { playbook_id: "pb", run_id: RUN, slug: "notes", version: 7, sections: [
        { id: "intro", content: "unchanged" },
        { id: "risks", content: "New risk" },
      ] },
    ],
  };
  vi.mocked(getServiceSupabase).mockReturnValue({ from: query } as never);
});

describe("get_changes", () => {
  it("pages from a cursor with current content once per key", async () => {
    const page = await readPlaybookChanges("pb", { since: "0" }, { memory: true, canvas: true }, NOW);
    expect(page.cursor).toBe("5");
    expect(page.has_more).toBe(false);
    expect(page.changes.map((c) => `${c.id}:${c.op}:${c.key ?? c.slug}`)).toEqual([
      "1:insert:plan", "2:update:plan", "3:update:notes", "4:insert:big", "5:delete:gone",
    ]);
    expect(page.changes[0].value).toBeUndefined();
    expect(page.changes[1]).toMatchObject({ value: { step: 2 }, description: "The plan", tags: ["team"], actor: "api_key:agent-2" });
    expect(page.changes[2]).toMatchObject({ run_id: RUN, version: 7, sections: ["risks"], section_content: { risks: "New risk" } });
    expect(page.changes[3]).toMatchObject({ content_omitted: "too_large" });
    expect(page.changes[3].value).toBeUndefined();
    expect(page.changes[4].value).toBeUndefined();
  });

  it("never moves the cursor past a change that may not have settled", async () => {
    tables.playbook_changes.push(change(6, "memory", "update", "plan", fresh));
    const page = await readPlaybookChanges("pb", { since: "4", include_content: false }, { memory: true, canvas: true }, NOW);
    expect(page.changes.map((c) => c.id)).toEqual(["5", "6"]);
    expect(page.cursor).toBe("5");
  });

  it("starts from the latest changes without a cursor", async () => {
    const page = await readPlaybookChanges("pb", { limit: 2, include_content: false }, { memory: true, canvas: true }, NOW);
    expect(page.changes.map((c) => c.id)).toEqual(["4", "5"]);
    expect(page.cursor).toBe("5");
  });

  it("leaves out canvas without canvas:read", async () => {
    const page = await readPlaybookChanges("pb", { since: "0", include_content: false }, { memory: true, canvas: false }, NOW);
    expect(page.changes.every((c) => c.kind === "memory")).toBe(true);
    expect(queries[0].filters).toContainEqual({ column: "kind", op: "in", value: ["memory"] });
  });

  it("reports has_more and rejects a bad cursor", async () => {
    const page = await readPlaybookChanges("pb", { since: "0", limit: 2, include_content: false }, { memory: true, canvas: true }, NOW);
    expect(page).toMatchObject({ cursor: "2", has_more: true });
    await expect(readPlaybookChanges("pb", { since: "abc" }, { memory: true, canvas: true }, NOW)).rejects.toThrow(/cursor/);
  });
});

describe("listen change details", () => {
  it("sends change details with the resource notification", () => {
    const uri = "playbook://g/memory";
    const events = diffListenSnapshots(
      1,
      { resourceSubscriptions: [uri] },
      { resources: { [uri]: "1" } },
      { resources: { [uri]: "2" }, details: { [uri]: { cursor: "9", changes: [{ id: "9", key: "plan" }] } } },
    ) as Array<{ params: { uri: string; _meta: Record<string, unknown> } }>;
    expect(events).toHaveLength(1);
    expect(events[0].params.uri).toBe(uri);
    expect(events[0].params._meta[CHANGES_META]).toEqual({ cursor: "9", changes: [{ id: "9", key: "plan" }] });
  });
});
