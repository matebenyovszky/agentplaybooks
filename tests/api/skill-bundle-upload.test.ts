import { createHash } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/playbooks/[guid]/bundles/route";
import { GET } from "@/app/api/playbooks/[guid]/bundles/[archive]/route";
import { resolvePrivatePlaybookActor, validatePlaybookCredential } from "@/app/api/_shared/auth";
import { getServiceSupabase } from "@/app/api/_shared/supabase";

vi.mock("@/app/api/_shared/supabase", () => ({ getServiceSupabase: vi.fn(), getSupabase: vi.fn() }));
vi.mock("@/app/api/_shared/auth", async original => ({
  ...await original<typeof import("@/app/api/_shared/auth")>(),
  validatePlaybookCredential: vi.fn(),
  resolvePrivatePlaybookActor: vi.fn(),
}));

const PB = "11111111-1111-4111-8111-111111111111";
const archive = gzipSync(Buffer.from([0, 1, 2, 255]));
const name = `${createHash("sha256").update(archive).digest("hex")}.tar.gz`;
let root: string;
let playbook: { id: string; visibility: string } | null;

const upload = (body: BodyInit) => POST(
  new Request("http://localhost/api/playbooks/arm/bundles", { method: "POST", body }),
  { params: Promise.resolve({ guid: "arm" }) },
);
const download = (file = name) => GET(
  new Request(`http://localhost/api/playbooks/arm/bundles/${file}`),
  { params: Promise.resolve({ guid: "arm", archive: file }) },
);

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "bundles-"));
  vi.stubEnv("SKILL_BUNDLE_DIR", root);
  playbook = { id: PB, visibility: "private" };
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: playbook }) };
  vi.mocked(getServiceSupabase).mockReturnValue({ from: () => query } as never);
  vi.mocked(validatePlaybookCredential).mockResolvedValue({ playbooks: { id: PB, guid: "arm" } } as never);
  vi.mocked(resolvePrivatePlaybookActor).mockResolvedValue({ kind: "playbook_key", role: "viewer", permissions: ["skills:read"] });
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

it("stores an archive under its digest and returns the same bytes", async () => {
  const response = await upload(archive);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ bundle: { archive: name }, size_bytes: archive.length });
  expect(await readdir(path.join(root, PB))).toEqual([name]);

  const served = await download();
  expect(served.status).toBe(200);
  expect(Buffer.from(await served.arrayBuffer())).toEqual(archive);
});

it("keeps nothing when the file is not an archive or the caller may not write", async () => {
  expect((await upload("plain text")).status).toBe(400);
  expect(await readdir(path.join(root, PB))).toEqual([]);
  vi.mocked(validatePlaybookCredential).mockResolvedValue(null);
  expect((await upload(archive)).status).toBe(401);
  expect(validatePlaybookCredential).toHaveBeenLastCalledWith(expect.anything(), "arm", "skills:write");
});

it("hides a private playbook's archive from callers who may not read its skills", async () => {
  await upload(archive);
  vi.mocked(resolvePrivatePlaybookActor).mockResolvedValue(null);
  expect((await download()).status).toBe(404);
  vi.mocked(resolvePrivatePlaybookActor).mockResolvedValue({ kind: "playbook_key", role: "viewer", permissions: ["secrets:read"] });
  expect((await download()).status).toBe(404);
  playbook = { id: PB, visibility: "public" };
  expect((await download()).status).toBe(200);
  // Another playbook does not reach it by knowing the digest.
  playbook = { id: "22222222-2222-4222-8222-222222222222", visibility: "public" };
  expect((await download()).status).toBe(404);
  playbook = { id: PB, visibility: "public" };
  expect((await download("../../etc/passwd")).status).toBe(404);
});

it("refuses uploads and points at references when no directory is configured", async () => {
  vi.stubEnv("SKILL_BUNDLE_DIR", "");
  const response = await upload(archive);
  expect(response.status).toBe(501);
  expect((await response.json()).error).toContain("repository and commit");
  expect((await download()).status).toBe(404);
});
