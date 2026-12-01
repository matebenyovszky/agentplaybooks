// Native Request/Response handler: shared by Next.js and the Worker dispatcher.
// @worker-native
import { getAuthenticatedUser } from "@/app/api/_shared/auth";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import { entraGroupMaxAgeHours, entraObjectId } from "@/lib/access-groups";
import type { AccessGroup } from "@/lib/supabase/types";

/**
 * Groups a playbook can be shared with.
 *
 *   GET  /api/groups   the groups the user belongs to or manages, and every
 *                      registered Entra group (to pick one when sharing)
 *   POST /api/groups   { name }                                  a local group, you as its manager
 *                      { name, source: "entra", external_id }    register an Entra group by object id
 *
 * Signed-in sessions only, as sharing itself.
 */

const MAX_NAME = 120;

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = getServiceSupabase();
  const [{ data: memberships, error: membershipError }, { data: entraGroups, error: entraError }] = await Promise.all([
    supabase.from("access_group_members").select("group_id, is_manager, synced_at").eq("user_id", user.id),
    supabase.from("access_groups").select("*").eq("source", "entra"),
  ]);
  if (membershipError || entraError) {
    return Response.json({ error: (membershipError ?? entraError)?.message }, { status: 500 });
  }

  const mine = new Map((memberships ?? []).map((row) => [row.group_id, row]));
  const localIds = [...mine.keys()].filter((id) => !(entraGroups ?? []).some((group) => group.id === id));
  let localGroups: AccessGroup[] = [];
  if (localIds.length > 0) {
    const { data, error } = await supabase.from("access_groups").select("*").in("id", localIds);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    localGroups = data ?? [];
  }

  const groups = [...localGroups, ...(entraGroups ?? [])];
  const counts = new Map<string, number>();
  if (groups.length > 0) {
    const { data: rows } = await supabase.from("access_group_members").select("group_id").in("group_id", groups.map((g) => g.id));
    for (const row of rows ?? []) counts.set(row.group_id, (counts.get(row.group_id) ?? 0) + 1);
  }

  const freshAfter = Date.now() - entraGroupMaxAgeHours() * 3_600_000;
  return Response.json(groups
    .map((group) => {
      const membership = mine.get(group.id);
      const isMember = !!membership && (group.source === "local" || new Date(membership.synced_at).getTime() > freshAfter);
      return {
        id: group.id,
        name: group.name,
        source: group.source,
        external_id: group.external_id,
        created_at: group.created_at,
        member_count: counts.get(group.id) ?? 0,
        is_member: isMember,
        is_manager: membership?.is_manager === true,
        synced_at: group.source === "entra" ? membership?.synced_at ?? null : null,
        may_manage: group.source === "entra" ? group.created_by === user.id : membership?.is_manager === true,
      };
    })
    .sort((a, b) => Number(b.is_member) - Number(a.is_member) || a.name.localeCompare(b.name)));
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > MAX_NAME) {
    return Response.json({ error: `Name the group (1-${MAX_NAME} characters).` }, { status: 400 });
  }
  const source = body?.source === undefined ? "local" : body.source;
  if (source !== "local" && source !== "entra") {
    return Response.json({ error: "source must be local or entra." }, { status: 400 });
  }

  const supabase = getServiceSupabase();
  if (source === "entra") {
    const externalId = entraObjectId(body?.external_id);
    if (!externalId) {
      return Response.json({ error: "external_id must be the Entra group's object id (a GUID)." }, { status: 400 });
    }
    const { data: existing } = await supabase
      .from("access_groups").select("id, name").eq("source", "entra").eq("external_id", externalId).maybeSingle();
    if (existing) {
      return Response.json({ error: "This Entra group is already registered.", group: existing }, { status: 409 });
    }
    const { data, error } = await supabase
      .from("access_groups")
      .insert({ name, source: "entra", external_id: externalId, created_by: user.id })
      .select("*")
      .single();
    if (error || !data) return Response.json({ error: error?.message ?? "Could not register the group" }, { status: 500 });
    return Response.json({ ...data, member_count: 0, is_member: false, is_manager: false, may_manage: true }, { status: 201 });
  }

  const { data, error } = await supabase
    .from("access_groups")
    .insert({ name, source: "local", created_by: user.id })
    .select("*")
    .single();
  if (error || !data) return Response.json({ error: error?.message ?? "Could not create the group" }, { status: 500 });
  const { error: memberError } = await supabase
    .from("access_group_members")
    .insert({ group_id: data.id, user_id: user.id, is_manager: true, added_by: user.id });
  if (memberError) {
    await supabase.from("access_groups").delete().eq("id", data.id);
    return Response.json({ error: memberError.message }, { status: 500 });
  }
  return Response.json({ ...data, member_count: 1, is_member: true, is_manager: true, may_manage: true }, { status: 201 });
}
