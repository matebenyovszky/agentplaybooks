// Native Request/Response handler: shared by Next.js and the Worker dispatcher.
// @worker-native
import { runWithAuditRequest } from "@/lib/audit-context";
import { getAuthenticatedUser } from "@/app/api/_shared/auth";
import { getPlaybookAccessRole } from "@/app/api/_shared/guards";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import { playbookIdentifierColumn } from "@/lib/playbook-identifier";
import {
  reencryptSecretsForTransfer,
  SecretReencryptionError,
  type VaultSecretRow,
} from "@/lib/playbook-ownership";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/playbooks/:guid/ownership  { "user_id": "<co-owner's account id>" }
 *
 * Make an accepted co-owner the primary owner. Any owner may do it, the
 * primary owner or a co-owner, including a co-owner naming themselves: that is
 * how a team takes over a playbook whose owner has left. The previous primary
 * owner stays a co-owner unless their account is disabled. Vault secrets are
 * re-encrypted for the new owner in the same transaction.
 *
 * Signed-in session only: an API key cannot move a playbook between accounts.
 */
async function handlePOST(request: Request, { params }: { params: Promise<{ guid: string }> }) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: "Sign in to transfer ownership. API keys cannot do this." }, { status: 401 });

  const { guid } = await params;
  const body = await request.json().catch(() => null) as { user_id?: unknown } | null;
  const target = typeof body?.user_id === "string" ? body.user_id.trim() : "";
  if (!UUID.test(target)) {
    return Response.json({ error: "Expected user_id: the account id of an accepted co-owner." }, { status: 400 });
  }

  const supabase = getServiceSupabase();
  const { data: playbook, error: findError } = await supabase
    .from("playbooks")
    .select("id, user_id")
    .eq(playbookIdentifierColumn(guid), guid)
    .maybeSingle();
  if (findError) return Response.json({ error: "Could not load the playbook." }, { status: 500 });
  if (!playbook) return Response.json({ error: "Playbook not found" }, { status: 404 });
  if ((await getPlaybookAccessRole(user.id, playbook.id)) !== "owner") {
    return Response.json({ error: "Only an owner can transfer ownership." }, { status: 403 });
  }
  if (target === playbook.user_id) {
    return Response.json({ error: "That account is already the primary owner." }, { status: 400 });
  }

  const { data: secrets, error: secretsError } = await supabase
    .from("secrets")
    .select("id, name, encrypted_value, iv, auth_tag")
    .eq("playbook_id", playbook.id);
  if (secretsError) return Response.json({ error: "Could not read the vault." }, { status: 500 });

  let reencrypted;
  try {
    reencrypted = await reencryptSecretsForTransfer(
      (secrets || []) as VaultSecretRow[], playbook.id, playbook.user_id, target);
  } catch (error) {
    if (error instanceof SecretReencryptionError) return Response.json({ error: error.message }, { status: 409 });
    throw error;
  }

  const { data: result, error } = await supabase.rpc("transfer_playbook_ownership", {
    p_playbook_id: playbook.id,
    p_from_user_id: playbook.user_id,
    p_to_user_id: target,
    p_secrets: reencrypted,
  });
  if (error) {
    if (error.code === "40001") {
      return Response.json({ error: "The playbook changed while the transfer was prepared. Nothing was changed; try again." }, { status: 409 });
    }
    if (error.code === "42501" || error.code === "22023") {
      return Response.json({ error: `${error.message}. Nothing was changed.` }, { status: 400 });
    }
    console.error("transfer_playbook_ownership failed", { playbookId: playbook.id, code: error.code, message: error.message });
    return Response.json({ error: "The transfer failed and nothing was changed." }, { status: 500 });
  }
  return Response.json(result);
}

export async function POST(request: Request, { params }: { params: Promise<{ guid: string }> }) {
  return runWithAuditRequest(request, () => handlePOST(request, { params }));
}
