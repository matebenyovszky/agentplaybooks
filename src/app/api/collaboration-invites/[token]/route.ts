// Native Request/Response handler: shared by Next.js and the Worker dispatcher.
// @worker-native
import { runWithAuditRequest } from "@/lib/audit-context";
import { getAuthenticatedUser } from "@/app/api/_shared/auth";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import { hashToken } from "@/lib/utils";

async function findInvite(token: string) {
  const supabase = getServiceSupabase();
  const tokenHash = await hashToken(token);
  const { data } = await supabase
    .from("playbook_collaborators")
    .select("id, playbook_id, user_id, role, accepted_at, invite_expires_at, playbooks!inner(id, name, user_id)")
    .eq("invite_token_hash", tokenHash)
    .single();
  return data;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const invite = await findInvite(token);
  if (!invite || invite.accepted_at || invite.user_id || new Date(invite.invite_expires_at ?? 0) <= new Date()) {
    return Response.json({ error: "Invite is invalid or expired" }, { status: 404 });
  }

  const joined = invite.playbooks as unknown as { id: string; name: string; user_id: string };
  return Response.json({
    playbook_name: joined.name,
    expires_at: invite.invite_expires_at,
    role: invite.role === "owner" || invite.role === "auditor" ? invite.role : "editor",
  });
}

async function handlePOST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { token } = await params;
  const invite = await findInvite(token);
  if (!invite || invite.accepted_at || invite.user_id || new Date(invite.invite_expires_at ?? 0) <= new Date()) {
    return Response.json({ error: "Invite is invalid or expired" }, { status: 404 });
  }

  const joined = invite.playbooks as unknown as { id: string; name: string; user_id: string };
  if (joined.user_id === user.id) {
    return Response.json({ error: "The owner cannot accept their own invite" }, { status: 409 });
  }

  const supabase = getServiceSupabase();
  const { data: existing } = await supabase
    .from("playbook_collaborators")
    .select("id")
    .eq("playbook_id", invite.playbook_id)
    .eq("user_id", user.id)
    .not("accepted_at", "is", null)
    .maybeSingle();
  if (existing) {
    await supabase.from("playbook_collaborators").delete().eq("id", invite.id);
    return Response.json({ playbook_id: invite.playbook_id, already_member: true });
  }

  const { data, error } = await supabase
    .from("playbook_collaborators")
    .update({ user_id: user.id, accepted_at: new Date().toISOString() })
    .eq("id", invite.id)
    .is("user_id", null)
    .is("accepted_at", null)
    .gt("invite_expires_at", new Date().toISOString())
    .select("playbook_id")
    .single();

  if (error || !data) {
    return Response.json({ error: "Invite was already used" }, { status: 409 });
  }
  return Response.json({ playbook_id: data.playbook_id });
}

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return runWithAuditRequest(request, () => handlePOST(request, { params }));
}
