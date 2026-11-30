// Native Request/Response handler: shared by Next.js and the Worker dispatcher.
// @worker-native
import { getAuthenticatedUser } from "@/app/api/_shared/auth";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import { mayManageGroup } from "@/lib/access-groups";

/**
 *   PATCH  /api/groups/:groupId/members/:userId  { is_manager }  make or unmake a manager (managers)
 *   DELETE /api/groups/:groupId/members/:userId                  remove a member (managers), or leave (yourself)
 *
 * Local groups only. A group always keeps at least one manager.
 */

type Params = { params: Promise<{ groupId: string; userId: string }> };

async function context(request: Request, params: Params["params"]) {
  const user = await getAuthenticatedUser(request);
  if (!user) return { ok: false as const, response: Response.json({ error: "Unauthorized" }, { status: 401 }) };
  const { groupId, userId } = await params;
  const supabase = getServiceSupabase();
  const { data: group } = await supabase
    .from("access_groups").select("id, source, created_by").eq("id", groupId).maybeSingle();
  if (!group) return { ok: false as const, response: Response.json({ error: "Group not found" }, { status: 404 }) };
  if (group.source !== "local") {
    return { ok: false as const, response: Response.json({ error: "An Entra group's members are managed in Entra ID." }, { status: 409 }) };
  }
  const { data: members } = await supabase
    .from("access_group_members").select("user_id, is_manager").eq("group_id", group.id);
  const target = (members ?? []).find((row) => row.user_id === userId);
  if (!target) return { ok: false as const, response: Response.json({ error: "Not a member of this group" }, { status: 404 }) };
  const managers = (members ?? []).filter((row) => row.is_manager).length;
  return { ok: true as const, user, group, target, managers, isManager: await mayManageGroup(user.id, group) };
}

export async function PATCH(request: Request, { params }: Params) {
  const found = await context(request, params);
  if (!found.ok) return found.response;
  const { group, target, managers, isManager } = found;
  if (!isManager) return Response.json({ error: "Only the group's managers may change roles." }, { status: 403 });
  const body = await request.json().catch(() => null) as { is_manager?: unknown } | null;
  if (typeof body?.is_manager !== "boolean") return Response.json({ error: "is_manager must be true or false." }, { status: 400 });
  if (!body.is_manager && target.is_manager && managers <= 1) {
    return Response.json({ error: "A group keeps at least one manager." }, { status: 409 });
  }
  const { data, error } = await getServiceSupabase()
    .from("access_group_members").update({ is_manager: body.is_manager })
    .eq("group_id", group.id).eq("user_id", target.user_id)
    .select("user_id, is_manager, synced_at, added_by").single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

export async function DELETE(request: Request, { params }: Params) {
  const found = await context(request, params);
  if (!found.ok) return found.response;
  const { user, group, target, managers, isManager } = found;
  if (!isManager && target.user_id !== user.id) {
    return Response.json({ error: "Only the group's managers may remove members." }, { status: 403 });
  }
  if (target.is_manager && managers <= 1) {
    return Response.json({ error: "A group keeps at least one manager. Delete the group instead." }, { status: 409 });
  }
  const { error } = await getServiceSupabase()
    .from("access_group_members").delete().eq("group_id", group.id).eq("user_id", target.user_id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ success: true });
}
