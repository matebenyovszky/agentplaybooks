import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/mcp/[guid]/route";
import { POST as managementPost } from "@/app/api/mcp/manage/route";
import { POST as controlPost } from "@/app/api/v1/control/[operation]/route";
import { getServiceSupabase, getSupabase } from "@/app/api/_shared/supabase";
import { skillReferenceWindow } from "@/lib/repositories/skill-context";

vi.mock("@/app/api/_shared/supabase", () => ({ getServiceSupabase: vi.fn(), getSupabase: vi.fn() }));
vi.mock("@/app/api/_shared/auth", async original => ({
  ...await original<typeof import("@/app/api/_shared/auth")>(),
  validateUserApiKey: vi.fn().mockResolvedValue({ user_id: "owner", permissions: ["full"] }),
  getAuthenticatedUser: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/app/api/_shared/guards", async original => ({
  ...await original<typeof import("@/app/api/_shared/guards")>(),
  getPlaybookAccessRole: vi.fn().mockResolvedValue("owner"),
}));
const own = "11111111-1111-4111-8111-111111111111";
const foreign = "22222222-2222-4222-8222-222222222222";
const body = "# Instructions\nUse references only when needed.\n\n## Setup\nConfigure the scheduler.\n\n## Backups\nKeep a daily backup.";
const fileBody = "# Operations\n## Cron\nRun the scheduler.\n### Check\nCheck status.\n```md\n## Example heading\n```\n## Backups\nDo not load this section for cron.\n";
const privateBody = "PRIVATE_OTHER_PLAYBOOK_FILE";
const attachments = [
  { id: "a1", skill_id: own, filename: "references/operations.md", content: fileBody, size_bytes: fileBody.length },
  { id: "a2", skill_id: foreign, filename: "private.md", content: privateBody },
];
const rows: Record<string, Record<string, unknown>[]> = {
  playbooks: [{ id: "pb", guid: "lean-context", name: "Demo", visibility: "public" }],
  skills: [{ id: own, playbook_id: "pb", name: "operations", content: body, priority: 50 },
    { id: foreign, playbook_id: "private-pb", name: "foreign", content: privateBody }],
  skill_attachments: attachments,
  memories: [{ playbook_id: "pb", key: "fact", summary: "Short summary", value: "FULL_MEMORY_VALUE", is_archived: false }],
  mcp_servers: [{ playbook_id: "pb", id: "server", name: "Demo", transport_config: { detail: "SERVER_CONFIGURATION_DETAIL" } }],
};
function database() {
  return { from(table: string) {
    let selected = "*";
    let window: [number, number] | undefined;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    const data = () => (rows[table] || []).filter(row => filters.every(test => test(row))).slice(window?.[0] ?? 0, window ? window[1] + 1 : undefined).map(row => {
      const base = selected.startsWith("*") ? row : Object.fromEntries(selected.split(", skill_attachments(")[0].split(",").map(key => key.trim()).map(key => [key, row[key]]));
      if (!selected.includes("skill_attachments(")) return base;
      return { ...base, skill_attachments: attachments.filter(file => file.skill_id === row.id).map(file => {
        if (selected.includes("skill_attachments(*)")) return file;
        return Object.fromEntries(Object.entries(file).filter(([key]) => key !== "content"));
      }) };
    });
    const query = {
      select: (columns: string) => { selected = columns; return query; },
      eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return query; },
      ilike: (key: string, value: string) => { filters.push(row => String(row[key]).toLowerCase() === value.toLowerCase()); return query; },
      order: () => query, limit: () => query,
      range: (from: number, to: number) => { window = [from, to]; return query; },
      single: async () => ({ data: data()[0] ?? null, error: null }),
      maybeSingle: async () => ({ data: data()[0] ?? null, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: data(), error: null }).then(resolve),
    };
    return query;
  } };
}
beforeEach(() => {
  vi.mocked(getServiceSupabase).mockReturnValue(database() as never);
  vi.mocked(getSupabase).mockReturnValue(database() as never);
});
async function rpc(method: string, params: object) {
  return (await POST(new Request("http://localhost/api/mcp/lean-context", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }))).json();
}
const call = (name: string, args: object) => rpc("tools/call", { name, arguments: args });

it("keeps discovery small and full-content exports explicit", async () => {
  const small = await call("list_skills", {});
  expect(small.result.structuredContent.skills[0].content).toBeUndefined();
  expect((await call("list_skills", { include_content: true })).result.structuredContent.skills[0].content).toBe(body);
  const skill = (await call("get_skill", { skill_id: own })).result.structuredContent;
  expect(skill.content).toBe(body);
  expect(skill.skill_attachments[0]).toMatchObject({ filename: "references/operations.md", size_bytes: fileBody.length });
  expect(JSON.stringify(skill)).not.toContain("Run the scheduler");
  const manifest = (await call("get_skill", { skill_id: own, include_content: false })).result.structuredContent;
  expect(manifest.content).toBeUndefined();
  expect(manifest.skill_attachments[0].filename).toBe("references/operations.md");
  expect((await call("get_skill", { skill_id: own, include_attachments: true })).result.structuredContent.skill_attachments[0].content).toBe(fileBody);
});

it.each(["core", "directory"])("supports both plugin skill reads through the %s account toolset", async toolset => {
  const read = async (name: string, args: object) => {
    const response = await managementPost(new Request(`http://localhost/api/mcp/manage?toolset=${toolset}`, {
      method: "POST", headers: { "Content-Type": "application/json", "X-API-Key": "test-key" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: {
        name, arguments: { playbook_id: "lean-context", ...args },
      } }),
    }));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.error).toBeUndefined();
    const result = payload.result.structuredContent;
    expect(JSON.parse(payload.result.content[0].text)).toEqual(result);
    return result;
  };

  const legacy = await read("get_skill", { skill_id: own });
  expect(legacy).toMatchObject({
    id: own, name: "operations", content: body,
    skill_attachments: [{ filename: "references/operations.md", size_bytes: fileBody.length }],
  });
  expect(legacy.skill_attachments[0].content).toBeUndefined();

  const section = "## Setup\nConfigure the scheduler.\n";
  expect(await read("get_skill_reference", {
    skill_id: "operations", filename: "SKILL.md", section: "Setup",
  })).toEqual({
    skill_id: own, filename: "SKILL.md", section: "Setup", content: section,
    offset: 0, next_offset: null, total_chars: section.length, truncated: false, section_start_line: 4,
  });
});

it("reads one bounded section and does not treat code-fence headings as boundaries", async () => {
  const result = (await call("get_skill_reference", { skill_id: own, filename: "references/operations.md", section: "Cron" })).result.structuredContent;
  expect(result.content).toContain("### Check");
  expect(result.content).toContain("## Example heading");
  expect(result.content).not.toContain("Do not load this section");
  expect(result.truncated).toBe(false);
  const text = "hello 🌍 continued";
  const first = skillReferenceWindow(text, { max_chars: 7 });
  const second = skillReferenceWindow(text, { offset: first.next_offset });
  expect(first.content + second.content).toBe(text);
  expect(() => skillReferenceWindow(text, { max_chars: 32001 })).toThrow("max_chars");
  expect(() => skillReferenceWindow(text, { section: "missing" })).toThrow("Section not found");
});

it("preserves order, pagination, and item errors in MCP and REST batch reads", async () => {
  const references = [
    { skill_id: own, filename: "SKILL.md", section: "Setup", max_chars: 12 },
    { skill_id: foreign, filename: "SKILL.md" },
    { skill_id: own, filename: "SKILL.md", section: "Backups" },
    { skill_id: own, filename: "SKILL.md", section: "Missing" },
    { skill_id: own, filename: "SKILL.md", max_chars: 6001 },
  ];
  const operation = "get_skill_references";
  const db = database();
  const from = vi.spyOn(db, "from");
  vi.mocked(getServiceSupabase).mockReturnValue(db as never);
  const mcp = await call(operation, { references });
  expect(mcp.error).toBeUndefined();
  expect(from.mock.calls.filter(([table]) => table === "skills")).toHaveLength(2);
  const result = mcp.result.structuredContent;
  expect(result.results).toEqual([
    { ok: true, reference: expect.objectContaining({ content: "## Setup\nCon", truncated: true, next_offset: 12 }) },
    { ok: false, error: "Skill not found" },
    { ok: true, reference: expect.objectContaining({ content: "## Backups\nKeep a daily backup.", next_offset: null }) },
    { ok: false, error: expect.stringContaining("Section not found") },
    { ok: false, error: expect.stringContaining("max_chars") },
  ]);
  for (const index of [0, 2]) {
    const single = await call("get_skill_reference", references[index]);
    expect(result.results[index].reference).toEqual(single.result.structuredContent);
  }
  const rest = await controlPost(new Request(`http://localhost/api/v1/control/${operation}`, {
    method: "POST", headers: { "Content-Type": "application/json", "X-API-Key": "test-key" },
    body: JSON.stringify({ playbook_id: "lean-context", references }),
  }), { params: Promise.resolve({ operation }) });
  expect(rest.status).toBe(200);
  expect(await rest.json()).toEqual(result);
});

it.each([0, 6])(
  "rejects a batch of %i items",
  async size => {
    const references = Array.from({ length: size }, () => ({ skill_id: own, filename: "SKILL.md" }));
    const response = await call("get_skill_references", { references });
    expect(response.error?.message).toContain("references must contain 1 to 5 items");
  },
);

it("refuses another playbook's files through both tools and legacy resource URIs", async () => {
  const result = await call("get_skill_reference", { skill_id: foreign, filename: "private.md" });
  expect(result.error).toBeDefined();
  expect(JSON.stringify(result)).not.toContain(privateBody);
  const resource = await rpc("resources/read", { uri: `playbook://lean-context/skills/${foreign}/attachments/a2` });
  expect(resource.error).toBeDefined();
  expect(JSON.stringify(resource)).not.toContain(privateBody);
});

it("keeps account summaries compact and restores complete records explicitly", async () => {
  async function read(includeContent: boolean) {
    const response = await managementPost(new Request("http://localhost/api/mcp/manage", {
      method: "POST", headers: { "Content-Type": "application/json", "X-API-Key": "test-key" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: {
        name: "get_playbook", arguments: { playbook_id: "pb", include_content: includeContent },
      } }),
    }));
    const payload = await response.json();
    expect(payload.error).toBeUndefined();
    return JSON.parse(payload.result.content[0].text);
  }
  const small = await read(false);
  expect(small.skills[0].content).toBeUndefined();
  expect(small.memories[0].summary).toBe("Short summary");
  expect(small.memories[0].value).toBeUndefined();
  expect(small.mcp_servers[0].transport_config).toBeUndefined();
  expect(small.memory_page).toEqual({ offset: 0, limit: 20, has_more: false, next_offset: null });
  const full = await read(true);
  expect(full.skills[0].content).toBe(body);
  expect(full.memories[0].value).toBe("FULL_MEMORY_VALUE");
  expect(full.mcp_servers[0].transport_config.detail).toBe("SERVER_CONFIGURATION_DETAIL");
  expect(full.persona).toEqual(small.persona);
  expect(full.memory_page).toBeUndefined();
});

it("pages compact memory metadata without dropping or leaking full values", async () => {
  const original = rows.memories;
  rows.memories = Array.from({ length: 25 }, (_, index) => ({
    playbook_id: "pb", key: `fact-${index}`, summary: `Summary ${index}`,
    value: "DO_NOT_LOAD_FULL_VALUE", is_archived: false,
  }));
  const read = async (args: object) => (await (await managementPost(new Request("http://localhost/api/mcp/manage", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: {
      name: "get_playbook", arguments: { playbook_id: "pb", ...args },
    } }),
  }))).json());
  try {
    const first = await read({});
    const small = JSON.parse(first.result.content[0].text);
    expect(small.memories).toHaveLength(20);
    expect(small.memory_page).toMatchObject({ has_more: true, next_offset: 20 });
    expect(JSON.stringify(first)).not.toContain("DO_NOT_LOAD_FULL_VALUE");
    const second = JSON.parse((await read({ memory_offset: small.memory_page.next_offset })).result.content[0].text);
    expect(second.memories.map((row: { key: string }) => row.key)).toEqual(["fact-20", "fact-21", "fact-22", "fact-23", "fact-24"]);
    expect(second.memory_page).toMatchObject({ has_more: false, next_offset: null });
    expect((await read({ memory_limit: 0 })).error).toBeDefined();
    const full = JSON.parse((await read({ include_content: true })).result.content[0].text);
    expect(full.memories).toHaveLength(25);
    expect(full.memories[0].value).toBe("DO_NOT_LOAD_FULL_VALUE");
  } finally {
    rows.memories = original;
  }
});

it("resolves a pinned code bundle on get_skill", async () => {
  const commit = "a".repeat(40);
  const document =
    `---\nname: arm\ndescription: Move\nbundle:\n  repository: https://github.com/a/b\n  commit: ${commit}\n  path: skills/arm\n---\n\n# Arm\n`;
  rows.skills.push({ id: "arm-id", playbook_id: "pb", name: "arm", content: document });
  try {
    const skill = (await call("get_skill", { skill_id: "arm" })).result.structuredContent;
    expect(skill.bundle).toMatchObject({ commit, url: `https://github.com/a/b/tree/${commit}/skills/arm`, directory: "b-aaaaaaaaaaaa/skills/arm" });
  } finally {
    rows.skills.pop();
  }
});
