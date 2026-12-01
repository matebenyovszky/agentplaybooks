import { getServerServiceSupabase as getServiceSupabase } from "@/lib/supabase/server";
import type { PlaybookAccessRole } from "@/lib/audit-access";

/**
 * Sharing a playbook with a group (see
 * supabase/migrations/20261130120000_playbook_group_sharing.sql).
 *
 * A group is either local (members managed in this app) or a Microsoft Entra
 * ID group, whose memberships are copied from the `groups` claim of the
 * user's ID token at each Entra sign-in. A group share grants editor or
 * auditor, never owner.
 */

export const GROUP_SHARE_ROLES = ["editor", "auditor"] as const;
export type GroupShareRole = (typeof GROUP_SHARE_ROLES)[number];

export function isGroupShareRole(value: unknown): value is GroupShareRole {
  return (GROUP_SHARE_ROLES as readonly unknown[]).includes(value);
}

const OBJECT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An Entra group's object id, normalised to lower case, or null. */
export function entraObjectId(value: unknown): string | null {
  return typeof value === "string" && OBJECT_ID.test(value.trim()) ? value.trim().toLowerCase() : null;
}

/**
 * How long an Entra membership counts after the sign-in that confirmed it.
 * Someone removed from the group in Entra keeps access through it at most
 * this long, even if they never sign in again. ENTRA_GROUP_MAX_AGE_HOURS,
 * default 168 (7 days), at least 1.
 */
export function entraGroupMaxAgeHours(env: Record<string, string | undefined> = process.env): number {
  const hours = Number.parseInt(env.ENTRA_GROUP_MAX_AGE_HOURS ?? "", 10);
  return Number.isFinite(hours) && hours >= 1 ? hours : 168;
}

const RANK: Record<PlaybookAccessRole, number> = { auditor: 1, editor: 2, owner: 3 };

/** The stronger of two roles; null counts as no access. */
export function strongerRole(
  left: PlaybookAccessRole | null,
  right: PlaybookAccessRole | null,
): PlaybookAccessRole | null {
  if (!left) return right;
  if (!right) return left;
  return RANK[right] > RANK[left] ? right : left;
}

/** The deployment has not applied the group migration yet: there are no group shares. */
function isMissingGroupSharing(error: { code?: string; message?: string }): boolean {
  return error.code === "PGRST202" || error.code === "42883" || error.code === "42P01" || error.code === "PGRST205"
    || Boolean(error.message?.includes("group_playbook_roles"));
}

/**
 * What the user may do through groups: one role per playbook, the strongest of
 * their groups' shares. Narrowed to one playbook when playbookId is given.
 */
export async function groupPlaybookRoles(
  userId: string,
  playbookId?: string,
): Promise<Map<string, PlaybookAccessRole>> {
  const { data, error } = await getServiceSupabase().rpc("group_playbook_roles", {
    p_user_id: userId,
    p_playbook_id: playbookId ?? null,
    p_entra_max_age: `${entraGroupMaxAgeHours()} hours`,
  });
  if (error) {
    if (isMissingGroupSharing(error)) return new Map();
    throw new Error(`Failed to check group access: ${error.message}`);
  }
  const roles = new Map<string, PlaybookAccessRole>();
  for (const row of (data ?? []) as Array<{ playbook_id: string; role: string }>) {
    if (row.role === "editor" || row.role === "auditor") roles.set(row.playbook_id, row.role);
  }
  return roles;
}

/**
 * The group object ids an Entra ID token lists, or "overage" when the user is
 * in more groups than fit in a token (Entra then names a Graph endpoint
 * instead), or null when the token carries no group claim at all.
 *
 * Configure the app registration to emit only "groups assigned to the
 * application", which keeps the claim small and avoids the overage.
 */
export function entraGroupClaim(claims: Record<string, unknown> | null): string[] | "overage" | null {
  if (!claims) return null;
  const names = claims._claim_names;
  if (names && typeof names === "object" && "groups" in (names as Record<string, unknown>)) return "overage";
  if (!Array.isArray(claims.groups)) return null;
  return claims.groups.flatMap((value) => {
    const id = entraObjectId(value);
    return id ? [id] : [];
  });
}

/** Replace the user's Entra memberships with the given groups. Returns how many registered groups matched. */
export async function syncEntraGroupMemberships(userId: string, groupIds: string[]): Promise<number> {
  const { data, error } = await getServiceSupabase().rpc("sync_entra_group_memberships", {
    p_user_id: userId,
    p_group_ids: groupIds,
  });
  if (error) {
    if (isMissingGroupSharing(error) || error.message?.includes("sync_entra_group_memberships")) return 0;
    throw new Error(`Failed to sync Entra groups: ${error.message}`);
  }
  return typeof data === "number" ? data : 0;
}

/** May this user manage the group: a manager of a local group, or whoever registered an Entra group? */
export async function mayManageGroup(userId: string, group: { id: string; source: string; created_by: string | null }): Promise<boolean> {
  if (group.source === "entra") return group.created_by === userId;
  const { data } = await getServiceSupabase()
    .from("access_group_members")
    .select("is_manager")
    .eq("group_id", group.id)
    .eq("user_id", userId)
    .maybeSingle();
  return data?.is_manager === true;
}
