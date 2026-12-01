/**
 * Groups a playbook can be shared with, and the share itself: who may create,
 * fill and empty a group, and that a group never becomes a playbook owner.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const OWNER = "owner-1";
const ANNA = "anna-1";
const STRANGER = "stranger-1";
const PLAYBOOK = "00000000-0000-4000-8000-0000000000d1";

let tables: Record<string, Row[]>;
let signedIn: string | null;
let counter = 0;

function builder(table: string) {
  const filters: Array<(row: Row) => boolean> = [];
  let action: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  let payload: Row | Row[] | null = null;
  let head = false;
  const rows = () => tables[table] ?? (tables[table] = []);
  const run = (): { data: unknown; error: { message: string; code?: string } | null; count?: number } => {
    if (action === "insert" || action === "upsert") {
      const inserted: Row[] = [];
      for (const value of Array.isArray(payload) ? payload : [payload!]) {
        if (table === "playbook_collaborators" && value.group_id
          && rows().some((row) => row.playbook_id === value.playbook_id && row.group_id === value.group_id)) {
          return { data: null, error: { message: "duplicate", code: "23505" } };
        }
        const existing = action === "upsert"
          ? rows().find((row) => row.group_id === value.group_id && row.user_id === value.user_id) : undefined;
        if (existing) { Object.assign(existing, value); inserted.push(existing); continue; }
        const row = { id: `id-${++counter}`, created_at: "2026-11-30", synced_at: "2026-11-30T00:00:00Z", ...value };
        rows().push(row);
        inserted.push(row);
      }
      return { data: inserted, error: null };
    }
    const matched = rows().filter((row) => filters.every((test) => test(row)));
    if (action === "update") { matched.forEach((row) => Object.assign(row, payload)); return { data: matched, error: null }; }
    if (action === "delete") {
      tables[table] = rows().filter((row) => !matched.includes(row));
      if (table === "access_groups") {
        const gone = new Set(matched.map((row) => row.id));
        tables.playbook_collaborators = tables.playbook_collaborators.filter((row) => !gone.has(row.group_id));
        tables.access_group_members = tables.access_group_members.filter((row) => !gone.has(row.group_id));
      }
      return { data: matched, error: null };
    }
    return head ? { data: null, error: null, count: matched.length } : { data: matched, error: null };
  };
  const query = {
    select(_columns?: string, options?: { head?: boolean }) { head = options?.head === true; return query; },
    insert(value: Row | Row[]) { action = "insert"; payload = value; return query; },
    upsert(value: Row) { action = "upsert"; payload = value; return query; },
    update(value: Row) { action = "update"; payload = value; return query; },
    delete() { action = "delete"; return query; },
    eq(key: string, value: unknown) { filters.push((row) => row[key] === value); return query; },
    in(key: string, values: unknown[]) { filters.push((row) => values.includes(row[key])); return query; },
    is(key: string, value: unknown) { filters.push((row) => (row[key] ?? null) === value); return query; },
    lt() { return query; },
    order() { return query; },
    async single() { const result = run(); const list = result.data as Row[] | null; return { data: list?.[0] ?? null, error: result.error ?? (list?.length ? null : { message: "none" }) }; },
    async maybeSingle() { const result = run(); return { data: (result.data as Row[] | null)?.[0] ?? null, error: result.error }; },
    then(resolve: (value: unknown) => unknown) { return Promise.resolve(run()).then(resolve); },
  };
  return query;
}

const supabase = {
  from: (table: string) => builder(table),
  rpc: async (name: string, args: Row) => {
    if (name === "find_user_id_by_email") {
      const user = tables.users.find((row) => row.email === String(args.p_email).toLowerCase());
      return { data: user?.id ?? null, error: null };
    }
    return { data: null, error: null };
  },
  auth: { admin: { getUserById: async (id: string) => ({ data: { user: tables.users.find((row) => row.id === id) ?? null } }) } },
};

vi.mock("@/app/api/_shared/supabase", () => ({ getServiceSupabase: () => supabase, getSupabase: () => supabase }));
vi.mock("@/lib/supabase/server", () => ({ getServerServiceSupabase: () => supabase }));
vi.mock("@/app/api/_shared/auth", () => ({ getAuthenticatedUser: async () => (signedIn ? { id: signedIn } : null) }));
vi.mock("@/app/api/_shared/guards", () => ({
  checkPlaybookOwnership: async (userId: string, playbookId: string) => userId === OWNER && playbookId === PLAYBOOK,
}));

const groups = await import("@/app/api/groups/route");
const group = await import("@/app/api/groups/[groupId]/route");
const members = await import("@/app/api/groups/[groupId]/members/route");
const member = await import("@/app/api/groups/[groupId]/members/[userId]/route");
const collaborators = await import("@/app/api/playbooks/[guid]/collaborators/route");

const json = (method: string, body?: unknown) => new Request("https://apb.example.test/api", {
  method, headers: { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
const groupParams = (groupId: string) => ({ params: Promise.resolve({ groupId }) });
const memberParams = (groupId: string, userId: string) => ({ params: Promise.resolve({ groupId, userId }) });
const playbookParams = { params: Promise.resolve({ guid: PLAYBOOK }) };

async function createLocalGroup(name = "Investigators") {
  signedIn = OWNER;
  const response = await groups.POST(json("POST", { name }));
  expect(response.status).toBe(201);
  return (await response.json()).id as string;
}

beforeEach(() => {
  counter = 0;
  signedIn = OWNER;
  tables = {
    users: [
      { id: OWNER, email: "owner@example.test" },
      { id: ANNA, email: "anna@example.test" },
      { id: STRANGER, email: "stranger@example.test" },
    ],
    playbooks: [{ id: PLAYBOOK, guid: PLAYBOOK, name: "Team", user_id: OWNER }],
    access_groups: [],
    access_group_members: [],
    playbook_collaborators: [],
  };
});

describe("groups", () => {
  it("requires a signed-in session", async () => {
    signedIn = null;
    expect((await groups.GET(json("GET"))).status).toBe(401);
    expect((await groups.POST(json("POST", { name: "x" }))).status).toBe(401);
  });

  it("makes the creator of a local group its manager", async () => {
    const id = await createLocalGroup();
    expect(tables.access_group_members).toEqual([expect.objectContaining({ group_id: id, user_id: OWNER, is_manager: true })]);
    const listed = await (await groups.GET(json("GET"))).json();
    expect(listed).toEqual([expect.objectContaining({ id, source: "local", is_member: true, may_manage: true, member_count: 1 })]);
  });

  it("registers an Entra group once, by its object id", async () => {
    const oid = "11111111-2222-4333-8444-555555555555";
    expect((await groups.POST(json("POST", { name: "IH Data", source: "entra", external_id: "not-a-guid" }))).status).toBe(400);
    const created = await groups.POST(json("POST", { name: "IH Data", source: "entra", external_id: oid.toUpperCase() }));
    expect(created.status).toBe(201);
    expect(tables.access_groups[0]).toMatchObject({ source: "entra", external_id: oid, created_by: OWNER });
    expect((await groups.POST(json("POST", { name: "Again", source: "entra", external_id: oid }))).status).toBe(409);
  });

  it("lets only a manager add members, by sign-in address, to a local group", async () => {
    const id = await createLocalGroup();
    signedIn = STRANGER;
    expect((await members.POST(json("POST", { email: "anna@example.test" }), groupParams(id))).status).toBe(403);
    signedIn = OWNER;
    expect((await members.POST(json("POST", { email: "nobody@example.test" }), groupParams(id))).status).toBe(404);
    const added = await members.POST(json("POST", { email: "Anna@example.test " }), groupParams(id));
    expect(added.status).toBe(201);
    expect(tables.access_group_members).toContainEqual(expect.objectContaining({ group_id: id, user_id: ANNA, is_manager: false }));

    signedIn = STRANGER;
    expect((await members.GET(json("GET"), groupParams(id))).status).toBe(403);
    signedIn = ANNA;
    const listed = await (await members.GET(json("GET"), groupParams(id))).json();
    expect(listed.map((row: Row) => row.email).sort()).toEqual(["anna@example.test", "owner@example.test"]);
  });

  it("does not edit an Entra group's members here", async () => {
    await groups.POST(json("POST", { name: "IH Data", source: "entra", external_id: "11111111-2222-4333-8444-555555555555" }));
    const id = tables.access_groups[0].id as string;
    expect((await members.POST(json("POST", { email: "anna@example.test" }), groupParams(id))).status).toBe(409);
  });

  it("keeps at least one manager, and lets a member leave", async () => {
    const id = await createLocalGroup();
    await members.POST(json("POST", { email: "anna@example.test" }), groupParams(id));
    expect((await member.DELETE(json("DELETE"), memberParams(id, OWNER))).status).toBe(409);
    expect((await member.PATCH(json("PATCH", { is_manager: false }), memberParams(id, OWNER))).status).toBe(409);
    signedIn = ANNA;
    expect((await member.PATCH(json("PATCH", { is_manager: true }), memberParams(id, ANNA))).status).toBe(403);
    expect((await member.DELETE(json("DELETE"), memberParams(id, ANNA))).status).toBe(200);
    expect(tables.access_group_members.map((row) => row.user_id)).toEqual([OWNER]);
  });

  it("lets only a manager rename or delete a group, and deleting it ends its shares", async () => {
    const id = await createLocalGroup();
    await collaborators.POST(json("POST", { group_id: id, role: "editor" }), playbookParams);
    signedIn = STRANGER;
    expect((await group.PATCH(json("PATCH", { name: "Mine" }), groupParams(id))).status).toBe(403);
    expect((await group.DELETE(json("DELETE"), groupParams(id))).status).toBe(403);
    signedIn = OWNER;
    expect((await group.PATCH(json("PATCH", { name: "Renamed" }), groupParams(id))).status).toBe(200);
    expect((await group.DELETE(json("DELETE"), groupParams(id))).status).toBe(200);
    expect(tables.playbook_collaborators).toEqual([]);
  });
});

describe("sharing a playbook with a group", () => {
  it("creates an active share without an invite link", async () => {
    const id = await createLocalGroup();
    const response = await collaborators.POST(json("POST", { group_id: id, role: "auditor" }), playbookParams);
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject({ group_id: id, role: "auditor", status: "active", group: { id, name: "Investigators" } });
    expect(body).not.toHaveProperty("invite_path");
    expect(tables.playbook_collaborators[0]).toMatchObject({ group_id: id, invited_by: OWNER, role: "auditor" });
    expect(tables.playbook_collaborators[0].invite_token_hash).toBeUndefined();

    const listed = await (await collaborators.GET(json("GET"), playbookParams)).json();
    expect(listed).toEqual([expect.objectContaining({ group_id: id, status: "active", group: expect.objectContaining({ name: "Investigators" }) })]);
  });

  it("never makes a group an owner, and refuses a second share or an unknown group", async () => {
    const id = await createLocalGroup();
    expect((await collaborators.POST(json("POST", { group_id: id, role: "owner" }), playbookParams)).status).toBe(400);
    expect((await collaborators.POST(json("POST", { group_id: "missing", role: "editor" }), playbookParams)).status).toBe(404);
    expect((await collaborators.POST(json("POST", { group_id: id }), playbookParams)).status).toBe(201);
    expect((await collaborators.POST(json("POST", { group_id: id }), playbookParams)).status).toBe(409);
  });

  it("is for the playbook's owners only", async () => {
    const id = await createLocalGroup();
    signedIn = ANNA;
    expect((await collaborators.POST(json("POST", { group_id: id, role: "editor" }), playbookParams)).status).toBe(403);
  });
});
