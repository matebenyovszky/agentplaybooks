import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getServerServiceSupabase } from "@/lib/supabase/server";
import {
  applyEntraGroupClaim,
  entraGroupClaim,
  entraObjectId,
  expireUnverifiedEntraMemberships,
  resolveEntraGroupsFromGraph,
} from "./access-groups";

vi.mock("@/lib/supabase/server", () => ({ getServerServiceSupabase: vi.fn() }));

type Row = Record<string, unknown>;

const USER = "user-1";
const LOCAL = "local-1";
const ENTRA = "entra-1";
const ENTRA_OID = "11111111-2222-4333-8444-555555555555";
const PLAYBOOK = "playbook-1";

let tables: Record<string, Row[]>;
const rpcCalls: Array<[string, Row]> = [];

function syncEntra(userId: string, groupIds: string[]) {
  const ids = new Set(groupIds.map((id) => id.toLowerCase()));
  tables.access_group_members = tables.access_group_members.filter((row) => {
    const group = tables.access_groups.find((candidate) => candidate.id === row.group_id);
    if (row.user_id !== userId || group?.source !== "entra") return true;
    return ids.has(String(group.external_id));
  });
  let kept = 0;
  for (const group of tables.access_groups) {
    if (group.source !== "entra" || !ids.has(String(group.external_id))) continue;
    const existing = tables.access_group_members.find(
      (row) => row.group_id === group.id && row.user_id === userId,
    );
    if (existing) existing.synced_at = "now";
    else tables.access_group_members.push({ group_id: group.id, user_id: userId, synced_at: "now" });
    kept += 1;
  }
  return kept;
}

function database() {
  return {
    rpc: async (name: string, args: Row) => {
      rpcCalls.push([name, args]);
      if (name === "sync_entra_group_memberships") {
        return { data: syncEntra(String(args.p_user_id), args.p_group_ids as string[]), error: null };
      }
      return { data: null, error: null };
    },
    from(table: string) {
      const filters: Array<(row: Row) => boolean> = [];
      let action: "select" | "insert" = "select";
      let payload: Row | null = null;
      const rows = () => tables[table] ?? (tables[table] = []);
      const matched = () => rows().filter((row) => filters.every((test) => test(row)));
      const query = {
        select() { return query; },
        insert(value: Row) { action = "insert"; payload = value; return query; },
        eq(key: string, value: unknown) { filters.push((row) => row[key] === value); return query; },
        in(key: string, values: unknown[]) { filters.push((row) => values.includes(row[key])); return query; },
        async single() {
          if (action === "insert" && payload) {
            rows().push(payload);
            return { data: payload, error: null };
          }
          return { data: matched()[0] ?? null, error: null };
        },
        then(resolve: (value: unknown) => unknown) {
          if (action === "insert" && payload) {
            rows().push(payload);
            return Promise.resolve({ data: [payload], error: null }).then(resolve);
          }
          return Promise.resolve({ data: matched(), error: null }).then(resolve);
        },
      };
      return query;
    },
  };
}

function seedMemberships() {
  tables = {
    access_groups: [
      { id: LOCAL, name: "Investigators", source: "local", external_id: null },
      { id: ENTRA, name: "IH Data", source: "entra", external_id: ENTRA_OID },
    ],
    access_group_members: [
      { group_id: LOCAL, user_id: USER, synced_at: "local" },
      { group_id: ENTRA, user_id: USER, synced_at: "entra" },
    ],
    playbook_collaborators: [
      { playbook_id: PLAYBOOK, group_id: ENTRA, role: "editor" },
      { playbook_id: PLAYBOOK, group_id: LOCAL, role: "auditor" },
    ],
    audit_logs: [],
  };
  rpcCalls.length = 0;
  vi.mocked(getServerServiceSupabase).mockReturnValue(database() as never);
}

beforeEach(() => {
  seedMemberships();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("entraGroupClaim", () => {
  it("lists registered-looking object ids from a groups claim", () => {
    expect(entraGroupClaim({
      groups: [ENTRA_OID.toUpperCase(), "not-a-guid", 1],
    })).toEqual([ENTRA_OID]);
  });

  it("treats an empty groups array as a verified empty list", () => {
    expect(entraGroupClaim({ groups: [] })).toEqual([]);
  });

  it("returns null when the claim is missing", () => {
    expect(entraGroupClaim(null)).toBeNull();
    expect(entraGroupClaim({})).toBeNull();
    expect(entraGroupClaim({ groups: "not-an-array" })).toBeNull();
  });

  it("reports overage from _claim_names, _claim_sources, or hasgroups", () => {
    expect(entraGroupClaim({ _claim_names: { groups: "src1" } })).toBe("overage");
    expect(entraGroupClaim({
      _claim_names: { groups: "src1" },
      _claim_sources: { src1: { endpoint: "https://graph.microsoft.com/v1.0/users/me/getMemberGroups" } },
      groups: [ENTRA_OID],
    })).toBe("overage");
    expect(entraGroupClaim({
      _claim_sources: { src1: { endpoint: "https://graph.microsoft.com/v1.0/users/me/getMemberGroups" } },
    })).toBe("overage");
    expect(entraGroupClaim({ hasgroups: true })).toBe("overage");
    expect(entraGroupClaim({ hasgroups: true, groups: [ENTRA_OID] })).toBe("overage");
  });

  it("does not treat hasgroups false as overage", () => {
    expect(entraGroupClaim({ hasgroups: false, groups: [ENTRA_OID] })).toEqual([ENTRA_OID]);
  });
});

describe("resolveEntraGroupsFromGraph", () => {
  it("is not wired: no Graph token or GroupMember.Read.All on this instance", async () => {
    expect(await resolveEntraGroupsFromGraph(USER, { oid: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" })).toBeNull();
  });
});

describe("applyEntraGroupClaim", () => {
  it("copies a verified groups claim and leaves local memberships in place", async () => {
    expect(await applyEntraGroupClaim(USER, [ENTRA_OID], {
      resolveFromGraph: async () => { throw new Error("Graph must not run on a verified claim"); },
    })).toBe(1);
    expect(tables.access_group_members).toEqual(expect.arrayContaining([
      expect.objectContaining({ group_id: LOCAL, user_id: USER }),
      expect.objectContaining({ group_id: ENTRA, user_id: USER }),
    ]));
    expect(rpcCalls).toEqual([["sync_entra_group_memberships", { p_user_id: USER, p_group_ids: [ENTRA_OID] }]]);
  });

  it("drops Entra memberships on a missing claim and leaves local groups", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await applyEntraGroupClaim(USER, null)).toBe("absent");
    expect(tables.access_group_members).toEqual([
      expect.objectContaining({ group_id: LOCAL, user_id: USER }),
    ]);
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toEqual({
      event: "entra.groups_unverified",
      reason: "missing_claim",
      dropped: 1,
      userId: USER,
    });
    expect(tables.audit_logs).toEqual([expect.objectContaining({
      playbook_id: PLAYBOOK,
      operation: "entra.groups_unverified",
      target: "reason=missing_claim dropped=1",
      status: "success",
      actor_type: "system",
      actor_id: USER,
      error_code: "missing_claim",
    })]);
    expect(JSON.stringify(tables.audit_logs)).not.toMatch(/eyJ|Bearer |id_token/i);
  });

  it("drops Entra memberships on overage", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await applyEntraGroupClaim(USER, "overage")).toBe("overage");
    expect(tables.access_group_members.map((row) => row.group_id)).toEqual([LOCAL]);
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toMatchObject({
      event: "entra.groups_unverified",
      reason: "overage",
      dropped: 1,
    });
    expect(tables.audit_logs[0]).toMatchObject({
      operation: "entra.groups_unverified",
      error_code: "overage",
      target: "reason=overage dropped=1",
    });
  });

  it("is idempotent: a second unverified sign-in drops nothing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expireUnverifiedEntraMemberships(USER, "overage");
    warn.mockClear();
    tables.audit_logs = [];
    expect(await expireUnverifiedEntraMemberships(USER, "overage")).toBe(0);
    expect(tables.access_group_members.map((row) => row.group_id)).toEqual([LOCAL]);
    expect(tables.audit_logs).toEqual([]);
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toMatchObject({ dropped: 0, reason: "overage" });
  });

  it("uses Graph when a resolver returns object ids, and fails closed if Graph throws", async () => {
    expect(await applyEntraGroupClaim(USER, "overage", {
      resolveFromGraph: async () => [ENTRA_OID],
    })).toBe(1);
    expect(tables.access_group_members.map((row) => row.group_id).sort()).toEqual([ENTRA, LOCAL]);
    expect(tables.audit_logs).toEqual([]);

    expect(await applyEntraGroupClaim(USER, "overage", {
      resolveFromGraph: async () => { throw new Error("graph unavailable"); },
    })).toBe("overage");
    expect(tables.access_group_members.map((row) => row.group_id)).toEqual([LOCAL]);
  });

  it("treats a Graph empty list as verified none, not as a missing claim", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await applyEntraGroupClaim(USER, null, { resolveFromGraph: async () => [] })).toBe(0);
    expect(tables.access_group_members.map((row) => row.group_id)).toEqual([LOCAL]);
    expect(warn).not.toHaveBeenCalled();
    expect(tables.audit_logs).toEqual([]);
  });
});

describe("entraObjectId", () => {
  it("normalises a GUID and rejects anything else", () => {
    expect(entraObjectId(` ${ENTRA_OID.toUpperCase()} `)).toBe(ENTRA_OID);
    expect(entraObjectId("not-a-guid")).toBeNull();
  });
});
