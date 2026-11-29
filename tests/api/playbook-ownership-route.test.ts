import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthenticatedUser } from "@/app/api/_shared/auth";
import { getPlaybookAccessRole } from "@/app/api/_shared/guards";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import { reencryptSecretsForTransfer } from "@/lib/playbook-ownership";
import { POST } from "@/app/api/playbooks/[guid]/ownership/route";

vi.mock("@/app/api/_shared/auth", () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock("@/app/api/_shared/guards", () => ({ getPlaybookAccessRole: vi.fn() }));
vi.mock("@/app/api/_shared/supabase", () => ({ getServiceSupabase: vi.fn() }));
vi.mock("@/lib/playbook-ownership", async (load) => ({
  ...(await load<typeof import("@/lib/playbook-ownership")>()),
  reencryptSecretsForTransfer: vi.fn(),
}));

const PRIMARY = "00000000-0000-4000-8000-0000000000a1";
const CO_OWNER = "00000000-0000-4000-8000-0000000000b1";
const PLAYBOOK = "00000000-0000-4000-8000-0000000000c3";

function client(rpcResult: { data: unknown; error: unknown }) {
  const playbookQuery = {
    select: vi.fn(), eq: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { id: PLAYBOOK, user_id: PRIMARY }, error: null }),
  };
  playbookQuery.select.mockReturnValue(playbookQuery);
  playbookQuery.eq.mockReturnValue(playbookQuery);
  const secretsQuery = {
    select: vi.fn(),
    eq: vi.fn().mockResolvedValue({ data: [{ id: "s1", name: "T", encrypted_value: "v2:x", iv: "i", auth_tag: "t" }], error: null }),
  };
  secretsQuery.select.mockReturnValue(secretsQuery);
  const rpc = vi.fn().mockResolvedValue(rpcResult);
  const from = vi.fn((table: string) => table === "playbooks" ? playbookQuery : secretsQuery);
  return { supabase: { from, rpc } as unknown as ReturnType<typeof getServiceSupabase>, rpc };
}

async function transfer(body: unknown) {
  return POST(new Request(`http://localhost/api/playbooks/${PLAYBOOK}/ownership`, {
    method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" },
  }), { params: Promise.resolve({ guid: PLAYBOOK }) });
}

describe("POST /api/playbooks/:guid/ownership", () => {
  beforeEach(() => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue({ id: CO_OWNER });
    vi.mocked(getPlaybookAccessRole).mockResolvedValue("owner");
    vi.mocked(reencryptSecretsForTransfer).mockResolvedValue([
      { id: "s1", previous_encrypted_value: "v2:x", encrypted_value: "v2:y", iv: "i2", auth_tag: "t2" },
    ]);
  });

  it("requires a signed-in session", async () => {
    vi.mocked(getAuthenticatedUser).mockResolvedValue(null);
    expect((await transfer({ user_id: CO_OWNER })).status).toBe(401);
  });

  it("refuses anyone who is not an owner", async () => {
    vi.mocked(getServiceSupabase).mockReturnValue(client({ data: null, error: null }).supabase);
    vi.mocked(getPlaybookAccessRole).mockResolvedValue("editor");
    expect((await transfer({ user_id: CO_OWNER })).status).toBe(403);
  });

  it("rejects a malformed target", async () => {
    expect((await transfer({ user_id: "bob" })).status).toBe(400);
  });

  it("lets a co-owner take the playbook over, passing the re-encrypted vault to the database", async () => {
    const { supabase, rpc } = client({ data: { owner_user_id: CO_OWNER, secrets_reencrypted: 1 }, error: null });
    vi.mocked(getServiceSupabase).mockReturnValue(supabase);
    const response = await transfer({ user_id: CO_OWNER });
    expect(response.status).toBe(200);
    expect(reencryptSecretsForTransfer).toHaveBeenCalledWith(expect.any(Array), PLAYBOOK, PRIMARY, CO_OWNER);
    expect(rpc).toHaveBeenCalledWith("transfer_playbook_ownership", expect.objectContaining({
      p_playbook_id: PLAYBOOK, p_from_user_id: PRIMARY, p_to_user_id: CO_OWNER,
      p_secrets: [expect.objectContaining({ id: "s1", previous_encrypted_value: "v2:x", encrypted_value: "v2:y" })],
    }));
  });

  it("reports a concurrent change as a conflict to retry", async () => {
    vi.mocked(getServiceSupabase).mockReturnValue(client({ data: null, error: { code: "40001", message: "secrets changed" } }).supabase);
    expect((await transfer({ user_id: CO_OWNER })).status).toBe(409);
  });

  it("refuses to transfer to the current primary owner", async () => {
    vi.mocked(getServiceSupabase).mockReturnValue(client({ data: null, error: null }).supabase);
    expect((await transfer({ user_id: PRIMARY })).status).toBe(400);
  });
});
