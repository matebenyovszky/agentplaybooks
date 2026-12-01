// Native Request/Response handler: shared by Next.js and the Worker dispatcher.
// @worker-native
import { runWithAuditRequest } from "@/lib/audit-context";
import { getAuthenticatedUser } from "@/app/api/_shared/auth";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import { mayManageGroup } from "@/lib/access-groups";

/**
 *   PATCH  /api/groups/:groupId   { name }   rename
 *   DELETE /api/groups/:groupId              delete; every playbook share with it ends
 *
 * Allowed to a manager of a local group, or to whoever registered an Entra group.
 */

type Params = { params: Promise<{ groupId: string }> };

async function managedGroup(request: Request, params: Params["params"]) {
  const user = await getAuthenticatedUser(request);
  if (!user) return { response: Response.json({ error: "Unauthorized" }, { status: 401 }) };
  const { groupId } = await params;
  const { data: group } = await getServiceSupabase()
    .from("access_groups").select("id, name, source, created_by").eq("id", groupId).maybeSingle();
  if (!group) return { response: Response.json({ error: "Group not found" }, { status: 404 }) };
  if (!(await mayManageGroup(user.id, group))) {
    return { response: Response.json({ error: "Only the group's managers may change it." }, { status: 403 }) };
  }
  return { group };
}

export async function PATCH(request: Request, { params }: Params) {
  const { group, response } = await managedGroup(request, params);
  if (!group) return response;
  const body = await request.json().catch(() => null) as { name?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 120) return Response.json({ error: "Name the group (1-120 characters)." }, { status: 400 });
  const { data, error } = await getServiceSupabase()
    .from("access_groups").update({ name }).eq("id", group.id).select("*").single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

async function handleDELETE(request: Request, { params }: Params) {
  const { group, response } = await managedGroup(request, params);
  if (!group) return response;
  // The shares go with the group (ON DELETE CASCADE); each is recorded as
  // collaborator.remove in its playbook's audit trail.
  const { error } = await getServiceSupabase().from("access_groups").delete().eq("id", group.id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ success: true });
}

export async function DELETE(request: Request, context: Params) {
  return runWithAuditRequest(request, () => handleDELETE(request, context));
}
