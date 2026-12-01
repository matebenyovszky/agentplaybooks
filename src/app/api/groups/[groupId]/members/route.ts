// Native Request/Response handler: shared by Next.js and the Worker dispatcher.
// @worker-native
import { getAuthenticatedUser } from "@/app/api/_shared/auth";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import { mayManageGroup } from "@/lib/access-groups";

/**
 *   GET  /api/groups/:groupId/members                       members (managers and members of the group)
 *   POST /api/groups/:groupId/members  { email, is_manager? }  add a person to a local group (managers)
 *
 * An Entra group's members are not edited here: they come from Entra, at each
 * member's sign-in.
 */

type Params = { params: Promise<{ groupId: string }> };
const MAX_MEMBERS = 500;

async function loadGroup(groupId: string) {
  const { data } = await getServiceSupabase()
    .from("access_groups").select("id, name, source, created_by").eq("id", groupId).maybeSingle();
  return data;
}

export async function GET(request: Request, { params }: Params) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { groupId } = await params;
  const group = await loadGroup(groupId);
  if (!group) return Response.json({ error: "Group not found" }, { status: 404 });

  const supabase = getServiceSupabase();
  const { data: rows, error } = await supabase
    .from("access_group_members").select("user_id, is_manager, synced_at, added_by").eq("group_id", group.id);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const isMember = (rows ?? []).some((row) => row.user_id === user.id);
  if (!isMember && !(await mayManageGroup(user.id, group))) {
    return Response.json({ error: "Only the group's members may list it." }, { status: 403 });
  }

  const emails = new Map<string, string>();
  await Promise.all((rows ?? []).map(async ({ user_id }) => {
    const { data: account } = await supabase.auth.admin.getUserById(user_id).catch(() => ({ data: null }));
    if (account?.user?.email) emails.set(user_id, account.user.email);
  }));
  return Response.json((rows ?? []).map((row) => ({ ...row, email: emails.get(row.user_id) ?? null })));
}

export async function POST(request: Request, { params }: Params) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { groupId } = await params;
  const group = await loadGroup(groupId);
  if (!group) return Response.json({ error: "Group not found" }, { status: 404 });
  if (group.source !== "local") {
    return Response.json({ error: "An Entra group's members are managed in Entra ID." }, { status: 409 });
  }
  if (!(await mayManageGroup(user.id, group))) {
    return Response.json({ error: "Only the group's managers may add members." }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { email?: unknown; is_manager?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!email || email.length > 320 || !email.includes("@")) {
    return Response.json({ error: "Give the person's sign-in e-mail address." }, { status: 400 });
  }
  if (body?.is_manager !== undefined && typeof body.is_manager !== "boolean") {
    return Response.json({ error: "is_manager must be true or false." }, { status: 400 });
  }

  const supabase = getServiceSupabase();
  const { data: memberId, error: lookupError } = await supabase.rpc("find_user_id_by_email", { p_email: email });
  if (lookupError) return Response.json({ error: lookupError.message }, { status: 500 });
  if (typeof memberId !== "string") {
    return Response.json({ error: "No account signs in with that address. The person signs in once first." }, { status: 404 });
  }

  const { count } = await supabase
    .from("access_group_members").select("user_id", { count: "exact", head: true }).eq("group_id", group.id);
  if ((count ?? 0) >= MAX_MEMBERS) return Response.json({ error: "Member limit reached" }, { status: 409 });

  const { data, error } = await supabase
    .from("access_group_members")
    .upsert({ group_id: group.id, user_id: memberId, is_manager: body?.is_manager === true, added_by: user.id },
      { onConflict: "group_id,user_id" })
    .select("user_id, is_manager, synced_at, added_by")
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ...data, email }, { status: 201 });
}
