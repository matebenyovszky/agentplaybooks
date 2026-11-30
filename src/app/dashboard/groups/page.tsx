"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Crown, Loader2, Pencil, Plus, Trash2, UserRound, Users } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";

type Group = {
  id: string;
  name: string;
  source: "local" | "entra";
  external_id: string | null;
  member_count: number;
  is_member: boolean;
  is_manager: boolean;
  synced_at: string | null;
  may_manage: boolean;
};

type Member = {
  user_id: string;
  email: string | null;
  is_manager: boolean;
  synced_at: string;
};

const card = "p-5 rounded-xl bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-slate-700/50";
const input = "px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-neutral-200 dark:border-slate-700 text-sm";
const button = "px-4 py-2 bg-amber-500 text-slate-950 rounded-lg font-medium flex items-center gap-2 disabled:opacity-50";

async function errorOf(response: Response, fallback: string) {
  const data = await response.json().catch(() => null);
  return typeof data?.error === "string" ? data.error : fallback;
}

export default function GroupsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [localName, setLocalName] = useState("");
  const [entraName, setEntraName] = useState("");
  const [entraId, setEntraId] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [newMember, setNewMember] = useState("");

  const load = useCallback(async () => {
    const response = await authFetch("/api/groups");
    if (response.ok) setGroups(await response.json());
    else setError(await errorOf(response, "Could not load groups"));
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const loadMembers = useCallback(async (groupId: string) => {
    const response = await authFetch(`/api/groups/${groupId}/members`);
    setMembers(response.ok ? await response.json() : []);
    if (!response.ok) setError(await errorOf(response, "Could not load members"));
  }, []);

  const toggle = async (groupId: string) => {
    setError(null);
    if (open === groupId) { setOpen(null); return; }
    setOpen(groupId);
    setMembers([]);
    await loadMembers(groupId);
  };

  const create = async (body: Record<string, string>) => {
    setBusy(true);
    setError(null);
    const response = await authFetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      setLocalName("");
      setEntraName("");
      setEntraId("");
      await load();
    } else setError(await errorOf(response, "Could not create the group"));
    setBusy(false);
  };

  const rename = async (group: Group) => {
    const name = prompt("New name for the group", group.name)?.trim();
    if (!name || name === group.name) return;
    const response = await authFetch(`/api/groups/${group.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (response.ok) await load();
    else setError(await errorOf(response, "Could not rename the group"));
  };

  const remove = async (group: Group) => {
    if (!confirm(`Delete "${group.name}"? Every playbook shared with it stops being shared with its members.`)) return;
    const response = await authFetch(`/api/groups/${group.id}`, { method: "DELETE" });
    if (response.ok) {
      if (open === group.id) setOpen(null);
      await load();
    } else setError(await errorOf(response, "Could not delete the group"));
  };

  const addMember = async (groupId: string) => {
    if (!newMember.trim()) return;
    setBusy(true);
    setError(null);
    const response = await authFetch(`/api/groups/${groupId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: newMember.trim() }),
    });
    if (response.ok) {
      setNewMember("");
      await Promise.all([loadMembers(groupId), load()]);
    } else setError(await errorOf(response, "Could not add the member"));
    setBusy(false);
  };

  const setManager = async (groupId: string, member: Member, isManager: boolean) => {
    const response = await authFetch(`/api/groups/${groupId}/members/${member.user_id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_manager: isManager }),
    });
    if (response.ok) await loadMembers(groupId);
    else setError(await errorOf(response, "Could not change the member"));
  };

  const removeMember = async (group: Group, member: Member) => {
    if (!confirm(`Remove ${member.email ?? "this member"} from "${group.name}"?`)) return;
    const response = await authFetch(`/api/groups/${group.id}/members/${member.user_id}`, { method: "DELETE" });
    if (response.ok) await Promise.all([loadMembers(group.id), load()]);
    else setError(await errorOf(response, "Could not remove the member"));
  };

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white flex items-center gap-2">
          <Users className="h-6 w-6 text-violet-400" /> Groups
        </h1>
        <p className="text-sm text-neutral-600 dark:text-slate-400 mt-2">
          Share a playbook with a group instead of inviting people one by one. A local group&apos;s members are managed
          here by its managers. An Entra ID group follows the directory: a member gets access after signing in with
          Microsoft (<code>agentplaybooks login --entra</code>), and loses it when Entra no longer lists them, at the
          latest a week after their last sign-in. Groups can be editors or auditors of a playbook, never owners.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className={card}>
          <h3 className="font-semibold mb-3">New local group</h3>
          <div className="flex gap-2">
            <input className={`${input} flex-1 min-w-0`} placeholder="Name, e.g. Investigations team" value={localName}
              onChange={(event) => setLocalName(event.target.value)} maxLength={120} />
            <button className={button} disabled={busy || !localName.trim()} onClick={() => create({ name: localName.trim() })}>
              <Plus className="h-4 w-4" /> Create
            </button>
          </div>
        </div>
        <div className={card}>
          <h3 className="font-semibold mb-3">Register an Entra ID group</h3>
          <div className="space-y-2">
            <input className={`${input} w-full`} placeholder="Name shown here" value={entraName}
              onChange={(event) => setEntraName(event.target.value)} maxLength={120} />
            <div className="flex gap-2">
              <input className={`${input} flex-1 min-w-0 font-mono`} placeholder="Object ID (GUID)" value={entraId}
                onChange={(event) => setEntraId(event.target.value)} />
              <button className={button} disabled={busy || !entraName.trim() || !entraId.trim()}
                onClick={() => create({ name: entraName.trim(), source: "entra", external_id: entraId.trim() })}>
                <Plus className="h-4 w-4" /> Register
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <div className={card}>
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
        ) : groups.length === 0 ? (
          <p className="text-sm text-neutral-500">No groups yet.</p>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-slate-800">
            {groups.map((group) => (
              <div key={group.id} className="py-3">
                <div className="flex items-center gap-3">
                  {group.source === "entra" ? <Building2 className="h-5 w-5 text-sky-500" /> : <Users className="h-5 w-5 text-violet-500" />}
                  <button className="flex-1 min-w-0 text-left" onClick={() => toggle(group.id)}>
                    <p className="text-sm font-medium truncate">{group.name}</p>
                    <p className="text-xs text-neutral-500">
                      {group.source === "entra" ? `Entra ID · ${group.external_id}` : "Local"}
                      {" · "}{group.member_count} {group.member_count === 1 ? "member" : "members"}
                      {group.is_manager ? " · you manage it" : group.is_member ? " · you are a member" : ""}
                    </p>
                  </button>
                  {group.may_manage && (
                    <>
                      <button onClick={() => rename(group)} className="p-2 text-neutral-500 hover:bg-neutral-500/10 rounded" aria-label="Rename group">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => remove(group)} className="p-2 text-red-500 hover:bg-red-500/10 rounded" aria-label="Delete group">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>

                {open === group.id && (
                  <div className="mt-3 ml-8 space-y-2">
                    {members.map((member) => (
                      <div key={member.user_id} className="flex items-center gap-2 text-sm">
                        {member.is_manager ? <Crown className="h-4 w-4 text-amber-500" /> : <UserRound className="h-4 w-4 text-blue-500" />}
                        <span className="flex-1 min-w-0 truncate">
                          {member.email ?? member.user_id}
                          {group.source === "entra" && (
                            <span className="text-xs text-neutral-500"> · last confirmed {new Date(member.synced_at).toLocaleString()}</span>
                          )}
                        </span>
                        {group.source === "local" && group.is_manager && (
                          <button onClick={() => setManager(group.id, member, !member.is_manager)}
                            className="px-2 py-1 text-xs rounded border border-neutral-300 dark:border-slate-700">
                            {member.is_manager ? "Make member" : "Make manager"}
                          </button>
                        )}
                        {group.source === "local" && group.is_manager && (
                          <button onClick={() => removeMember(group, member)} className="p-1 text-red-500 hover:bg-red-500/10 rounded" aria-label="Remove member">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    {members.length === 0 && (
                      <p className="text-xs text-neutral-500">
                        {group.source === "entra" ? "Nobody has signed in with this group yet." : "No members."}
                      </p>
                    )}
                    {group.source === "local" && group.is_manager && (
                      <div className="flex gap-2 pt-2">
                        <input className={`${input} flex-1 min-w-0`} placeholder="Sign-in e-mail address" value={newMember}
                          onChange={(event) => setNewMember(event.target.value)} />
                        <button className={button} disabled={busy || !newMember.trim()} onClick={() => addMember(group.id)}>
                          <Plus className="h-4 w-4" /> Add
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
