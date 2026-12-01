"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Check, Copy, Crown, Link2, Loader2, Trash2, UserRound, Users } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";

type CollaboratorRole = "owner" | "editor" | "auditor";

type CollaboratorRow = {
  id: string;
  user_id: string | null;
  group_id?: string | null;
  group?: { id: string; name: string; source: "local" | "entra"; external_id: string | null } | null;
  display_name: string | null;
  email?: string | null;
  status: "active" | "pending" | "expired";
  invite_expires_at: string | null;
  role?: CollaboratorRole;
};

type GroupOption = { id: string; name: string; source: "local" | "entra"; is_member: boolean };

const ROLE_LABEL: Record<CollaboratorRole, string> = {
  owner: "Co-owner",
  editor: "Editor",
  auditor: "Auditor",
};

export function CollaborationManager({
  playbookId,
  primaryOwnerId,
  currentUserId,
  onOwnershipChanged,
}: {
  playbookId: string;
  primaryOwnerId?: string | null;
  currentUserId?: string | null;
  onOwnershipChanged?: () => void;
}) {
  const [rows, setRows] = useState<CollaboratorRow[]>([]);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [transferring, setTransferring] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>("editor");
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [groupId, setGroupId] = useState("");
  const [groupRole, setGroupRole] = useState<"editor" | "auditor">("editor");
  const [sharing, setSharing] = useState(false);
  const isPrimaryOwner = !!currentUserId && currentUserId === primaryOwnerId;

  const load = useCallback(async () => {
    const response = await authFetch(`/api/playbooks/${playbookId}/collaborators`);
    const data = await response.json().catch(() => null);
    if (response.ok && Array.isArray(data)) setRows(data as CollaboratorRow[]);
    else setError(typeof data?.error === "string" ? data.error : "Could not load collaborators");
    setLoading(false);
  }, [playbookId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    void (async () => {
      const response = await authFetch("/api/groups");
      if (response.ok) setGroups(await response.json());
    })();
  }, []);

  const shareWithGroup = async () => {
    if (!groupId) return;
    setSharing(true);
    setError(null);
    const response = await authFetch(`/api/playbooks/${playbookId}/collaborators`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ group_id: groupId, role: groupRole }),
    });
    const data = await response.json().catch(() => null);
    if (response.ok) {
      setGroupId("");
      await load();
    } else {
      setError(typeof data?.error === "string" ? data.error : "Could not share with the group");
    }
    setSharing(false);
  };

  const createInvite = async () => {
    setCreating(true);
    setError(null);
    const response = await authFetch(`/api/playbooks/${playbookId}/collaborators`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: inviteRole }),
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data?.invite_path) {
      setInviteUrl(`${window.location.origin}${data.invite_path}`);
      await load();
    } else {
      setError(typeof data?.error === "string" ? data.error : "Could not create invite");
    }
    setCreating(false);
  };

  const copyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const remove = async (row: CollaboratorRow) => {
    const self = row.user_id !== null && row.user_id === currentUserId;
    const question = self
      ? "Leave this playbook? You lose access unless someone shares it with you again."
      : row.group
        ? `Stop sharing with the group "${row.group.name}"? Its members lose the access it gave them.`
        : "Remove this collaborator or revoke this invite?";
    if (!confirm(question)) return;
    const response = await authFetch(`/api/playbooks/${playbookId}/collaborators/${row.id}`, { method: "DELETE" });
    if (response.ok) {
      setRows((current) => current.filter((item) => item.id !== row.id));
      if (self) onOwnershipChanged?.();
    } else setError("Could not revoke access");
  };

  const makePrimaryOwner = async (row: CollaboratorRow) => {
    if (!row.user_id) return;
    const who = row.user_id === currentUserId ? "yourself" : row.email || row.display_name || "this co-owner";
    const consequence = isPrimaryOwner
      ? "You stay a co-owner."
      : "The current primary owner stays a co-owner, unless their account is disabled.";
    if (!confirm(`Make ${who} the primary owner? The playbook's vault secrets are re-encrypted for the new owner. ${consequence}`)) return;
    setTransferring(row.id);
    setError(null);
    setNotice(null);
    const response = await authFetch(`/api/playbooks/${playbookId}/ownership`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: row.user_id }),
    });
    const data = await response.json().catch(() => null);
    if (response.ok) {
      setNotice(`Ownership transferred. ${Number(data?.secrets_reencrypted ?? 0)} secret(s) re-encrypted.`);
      await load();
      onOwnershipChanged?.();
    } else {
      setError(typeof data?.error === "string" ? data.error : "Could not transfer ownership");
    }
    setTransferring(null);
  };

  const label = (row: CollaboratorRow) =>
    row.display_name || row.email || `User ${row.user_id?.slice(0, 8)}`;

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-slate-700/50">
        <h3 className="font-semibold text-neutral-900 dark:text-white mb-2">Invite a collaborator</h3>
        <p className="text-sm text-neutral-600 dark:text-slate-400 mb-4">
          The link can be accepted once and expires after 72 hours. Co-owners have every owner right: API keys, sharing, visibility, audit and deletion, and any owner can make a co-owner the primary owner. Use it for team playbooks, so the team keeps them when someone leaves. Editors can edit content, manage secrets and view API-key metadata. Auditors can read and export the audit trail and playbook metadata, but cannot read secret values or change anything.
        </p>
        <div className="flex flex-wrap gap-3 mb-4">
          {(["editor", "owner", "auditor"] as const).map((role) => (
            <label key={role} className="text-sm flex items-center gap-2">
              <input type="radio" name="invite-role" checked={inviteRole === role} onChange={() => setInviteRole(role)} />
              {ROLE_LABEL[role]}
            </label>
          ))}
        </div>
        <button
          onClick={createInvite}
          disabled={creating}
          className="px-4 py-2 bg-amber-500 text-slate-950 rounded-lg font-medium flex items-center gap-2 disabled:opacity-50"
        >
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
          Create invite link
        </button>

        {inviteUrl && (
          <div className="mt-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
            <p className="text-xs text-amber-700 dark:text-amber-300 mb-2">Copy now — this link will not be shown again.</p>
            <div className="flex gap-2">
              <input readOnly value={inviteUrl} className="flex-1 min-w-0 px-3 py-2 rounded bg-white dark:bg-slate-950 border border-neutral-200 dark:border-slate-700 text-sm font-mono" />
              <button onClick={copyInvite} className="px-3 py-2 rounded bg-slate-800 text-white" aria-label="Copy invite link">
                {copied ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
        {notice && <p className="mt-3 text-sm text-green-600 dark:text-green-400">{notice}</p>}
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-slate-700/50">
        <h3 className="font-semibold text-neutral-900 dark:text-white mb-2">Share with a group</h3>
        <p className="text-sm text-neutral-600 dark:text-slate-400 mb-4">
          Every member of the group gets the role at once, and loses it on leaving the group. An Entra ID group follows
          the directory. A group can be an editor or an auditor, not a co-owner. Manage groups on the{" "}
          <Link href="/dashboard/groups" className="text-amber-600 dark:text-amber-400 underline">Groups</Link> page.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={groupId}
            onChange={(event) => setGroupId(event.target.value)}
            className="px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-neutral-200 dark:border-slate-700 text-sm min-w-0 max-w-full"
          >
            <option value="">{groups.length === 0 ? "No groups yet" : "Choose a group"}</option>
            {groups
              .filter((group) => !rows.some((row) => row.group_id === group.id))
              .map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name} ({group.source === "entra" ? "Entra ID" : "local"})
                </option>
              ))}
          </select>
          {(["editor", "auditor"] as const).map((role) => (
            <label key={role} className="text-sm flex items-center gap-2">
              <input type="radio" name="group-role" checked={groupRole === role} onChange={() => setGroupRole(role)} />
              {ROLE_LABEL[role]}
            </label>
          ))}
          <button
            onClick={shareWithGroup}
            disabled={sharing || !groupId}
            className="px-4 py-2 bg-amber-500 text-slate-950 rounded-lg font-medium flex items-center gap-2 disabled:opacity-50"
          >
            {sharing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
            Share
          </button>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-slate-700/50">
        <h3 className="font-semibold text-neutral-900 dark:text-white mb-1">People, groups and pending invites</h3>
        <p className="text-xs text-neutral-500 mb-4">
          {isPrimaryOwner
            ? "You are the primary owner: the vault secrets are encrypted under your account."
            : "You are a co-owner. The primary owner's account encrypts the vault secrets."}
        </p>
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-neutral-500">Only you have access.</p>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-slate-800">
            {rows.map((row) => {
              const role = row.role ?? "editor";
              const active = row.status === "active";
              return (
                <div key={row.id} className="py-3 flex items-center gap-3">
                  {row.group
                    ? (row.group.source === "entra" ? <Building2 className="h-5 w-5 text-sky-500" /> : <Users className="h-5 w-5 text-violet-500" />)
                    : role === "owner" ? <Crown className="h-5 w-5 text-amber-500" /> : <UserRound className="h-5 w-5 text-blue-500" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {row.group ? row.group.name : active ? label(row) : "Invite link"}
                      {active && row.user_id !== null && row.user_id === currentUserId ? " (you)" : ""}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {row.group
                        ? `${row.group.source === "entra" ? "Entra ID group" : "Group"} · ${ROLE_LABEL[role]}`
                        : active
                          ? ROLE_LABEL[role]
                          : `${row.status} ${ROLE_LABEL[role].toLowerCase()} invite · expires ${new Date(row.invite_expires_at ?? 0).toLocaleString()}`}
                    </p>
                  </div>
                  {active && role === "owner" && !row.group && (
                    <button
                      onClick={() => makePrimaryOwner(row)}
                      disabled={transferring !== null}
                      className="px-3 py-1.5 text-xs rounded-lg border border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 disabled:opacity-50 flex items-center gap-1"
                    >
                      {transferring === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Crown className="h-3 w-3" />}
                      Make primary owner
                    </button>
                  )}
                  <button onClick={() => remove(row)} className="p-2 text-red-500 hover:bg-red-500/10 rounded" aria-label="Remove access">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
