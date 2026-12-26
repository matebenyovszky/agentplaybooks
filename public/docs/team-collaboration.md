# Team Collaboration

Playbook owners can invite other signed-in users to edit a playbook without sharing an API key.

The permission model is intentionally small: a primary owner, co-owners, and two
collaborator roles, **Editor** and **Auditor**. Editors change content.
Auditors read and export the audit trail and enough playbook metadata to name
it. Editors may also manage secrets and inspect API-key metadata; auditors
cannot read secrets or copy playbook content. Co-owners hold every owner right:
API keys, collaborators, visibility, audit and deletion. API-key creation, rotation and
revocation, sharing, visibility and deletion stay with the owners. Any owner can
promote an accepted co-owner to primary owner. An ownership transfer writes a
`playbook.transfer` audit event.

## Share a playbook

1. Open the playbook in the dashboard.
2. Open **Sharing**.
3. Create an invite link and copy it immediately.
4. Send the link to the intended collaborator through a trusted channel.
5. The collaborator opens the link, signs in if necessary, reviews the access summary, and accepts.

The shared playbook then appears on the editor's dashboard with a **Shared** badge.

The link expires after 72 hours, can be accepted once, and is stored only as a SHA-256 hash. The owner can revoke a pending link or remove an editor at any time.

Each playbook can have at most 25 active editors and pending invitations in total. Expired pending invitations are cleaned up when the owner creates a new link.

## Access boundaries

| Capability | Owner | Editor | Auditor |
| --- | --- | --- | --- |
| View and edit playbook content | Yes | Yes | Metadata only |
| Edit skills, MCP servers, persona, attachments, canvas, and memory | Yes | Yes | No |
| Read / export / verify audit logs | Yes | No | Yes |
| Change visibility | Yes | No | No |
| Manage collaborators | Yes | No | No |
| Inspect playbook API-key metadata | Yes | Yes | No |
| Create, rotate or revoke playbook API keys | Yes | No | No |
| View or manage secrets | Yes | Yes | No |
| Delete the playbook | Yes | No | No |

Co-owners hold every owner right. Any owner can promote an accepted co-owner to primary owner. An ownership transfer writes a `playbook.transfer` audit event.

An editor can also use their own account-level User API Key to automate the content operations that their account is allowed to perform. The same owner-only boundaries still apply. A playbook-scoped API key remains a separate machine credential and does not create collaborator membership.

## Group sharing

An owner can share a playbook with a group instead of inviting people one by one. Open **Sharing** and choose **Share with a group**. There is no invite to accept: the share is active at once. Grouping access around existing teams helps meet access-control requirements.

- **Local groups** are managed under **Dashboard → Groups**. The creator is the first manager; managers add people by their sign-in address. Local memberships do not lapse.
- **Microsoft Entra ID groups** are registered by their object id. Their members are managed in Entra ID, not in AgentPlaybooks.

A group share can grant **Editor** or **Auditor** only, never owner or co-owner. If a person is also invited individually, or belongs to several groups, the strongest role applies. A group share counts towards the limit of 25 per playbook.

### Entra ID membership

Membership is copied from the `groups` claim of the ID token at desktop sign-in (`agentplaybooks login --entra`) and each time that session is renewed. Signing in to the web dashboard does not update it. A sign-in whose `groups` claim no longer lists the group ends the membership.

If the token has no `groups` claim, or reports a group overage (`_claim_names` / `_claim_sources`, or `hasgroups` — typically more than about 200 groups), that user's Entra-derived memberships are treated as stale and removed at once. Local groups are not affected. Tenants that hit the limit should use group filtering, app roles, or **Groups assigned to the application**, so the claim stays under the limit.

A membership lapses 168 hours after the last sign-in that confirmed it. On a self-hosted instance, set `ENTRA_GROUP_MAX_AGE_HOURS` to change this (minimum 1).

### Audit and removal

Every change to a group share is written to the playbook's audit log: `collaborator.invite` when it is created and `collaborator.remove` when it is removed, including when the group is deleted. To change the role, remove the share and add it again. The target is `collaborator:group:<group id>`. People joining or leaving a group are not recorded in the playbook's audit log, except when Entra-derived memberships are dropped because the token could not verify them: that writes `entra.groups_unverified` with the reason (`missing_claim` or `overage`) and the number of memberships dropped.

## Why API keys are not used for people

Playbook API keys are bearer credentials intended for agents and integrations. They are not tied to a human identity and can be copied or forwarded. Collaboration invitations instead bind access to the authenticated account that accepts the one-time link, making access attributable and independently revocable.

## Security properties

- Invite tokens contain 256 bits of cryptographic randomness and are returned only when created.
- Only a SHA-256 digest is stored in the database; the raw link cannot be recovered later.
- Acceptance is atomic, so concurrent attempts cannot reuse the same invitation.
- Pending links expire after 72 hours and can be revoked before acceptance.
- An owner cannot accept their own invite.
- Removing an editor immediately removes membership-based access without rotating agent API keys.
- Editors may manage secrets and inspect API-key metadata. API-key mutation, visibility, sharing, ownership and deletion remain owner-only. Auditors cannot access secret values or fork content.

Treat an unexpired invitation link as a temporary credential. Send it privately, revoke it if it reaches the wrong person, and create a replacement.

## Collaboration API

The dashboard uses session-authenticated endpoints. Collaboration management is never authorized with a playbook API key.

| Method | Endpoint | Who | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/playbooks/:id/collaborators` | Owner | List editors and pending or expired invitations |
| `POST` | `/api/playbooks/:id/collaborators` | Owner | Create a one-time invitation |
| `DELETE` | `/api/playbooks/:id/collaborators/:collaboratorId` | Owner | Remove an editor or revoke an invitation |
| `POST` | `/api/playbooks/:id/ownership` | Owner | Promote an accepted co-owner to primary owner |
| `GET` | `/api/collaboration-invites/:token` | Anyone with link | Preview a valid invitation |
| `POST` | `/api/collaboration-invites/:token` | Signed-in recipient | Accept the invitation |

The create response contains `invite_path` once. Build the full URL with your deployment origin and do not log or persist it as ordinary analytics data.

## Revoking access

Open **Sharing**, find the editor or invitation, and choose remove. Removing an active editor does not delete their account or any content they previously contributed; it only ends future membership access. If a person also received a separate playbook or User API Key, revoke that credential separately.

## Troubleshooting

- **Invite unavailable:** the link is invalid, expired, revoked, or already accepted. Ask the owner for a new link.
- **The owner opened their own link:** owners cannot join their own playbook as editors.
- **A removed editor still has agent access:** check whether they hold a separate API key; collaborator removal does not revoke unrelated credentials.
- **A shared playbook is missing:** confirm the invitation was accepted with the intended account, then refresh the dashboard.
