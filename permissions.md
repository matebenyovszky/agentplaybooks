# Permissions System

This document outlines the permission and visibility system for AgentPlaybooks.

## Visibility Levels

Playbooks now use a `visibility` setting instead of a simple boolean.

- **Private** (`private`): Only the owner, accepted human editors, and clients with valid API keys can access.
- **Public** (`public`): Visible to everyone, appears in "Explore" and search results.
- **Unlisted** (`unlisted`): Accessible by anyone who has the link (GUID/ID) but hidden from search and lists.

## Role-Based Access Control (RBAC)

API Keys are now assigned a **Role**, which determines their permissions.

### Roles

1.  **Viewer** (`viewer`)
    - Read-only access to Playbook data (Memories, Skills, Personas).
    - Cannot modify data.
    - Default for new keys.

2.  **Coworker** (`coworker`)
    - Read and Write access.
    - Can list, create, update, and delete memories and skills.
    - Suitable for collaborative agents.

3.  **Auditor** (`auditor`)
    - Read and export the playbook audit trail.
    - Cannot read secret values or mutate playbook content.

4.  **Admin** (`admin`)
    - Full access to everything.
    - Can modify Playbook settings (name, description, visibility).
    - Has full agent/API access within the playbook permission model.
    - Human-only control-plane actions such as deleting the playbook, managing collaborators, and managing API keys remain with the owners (the primary owner and co-owners).

## Human Collaboration

- Human access is stored separately in `playbook_collaborators`; an API key is never converted into a user session.
- Collaborator roles: `owner` (co-owner), `editor` (default) and `auditor`.
- Co-owners hold every owner right: API keys, collaborators (including other co-owners), visibility, audit and deletion. Use them for team playbooks, so a playbook does not leave with one person's account.
- The primary owner (`playbooks.user_id`) is the account whose derived key encrypts the playbook's vault. Any owner can make an accepted co-owner the primary owner, including themselves, which is how a team takes over the playbook of someone who left: `POST /api/playbooks/:id/ownership` with `{"user_id": "<co-owner>"}`, session only. The server re-encrypts every secret for the new owner and swaps ciphertext and owner in one transaction (`transfer_playbook_ownership`), refusing if any secret changed meanwhile. The previous owner stays a co-owner unless their account is disabled; the transfer is recorded as `playbook.transfer`.
- Groups: an owner can share a playbook with a group instead of inviting people one by one (`POST /api/playbooks/:id/collaborators` with `{"group_id": "<group>", "role": "editor" | "auditor"}`, session only). The share is active at once; every member of the group gets the role and loses it on leaving the group. A group is never a co-owner: whoever controls its membership would otherwise control the playbook's keys and sharing. Where a person is both invited and in a group, the stronger role wins.
  - **Local groups** (`/dashboard/groups`, `/api/groups`): the creator is the first manager; managers add people by their sign-in address, rename and delete the group. A group always keeps a manager. Deleting a group ends its shares.
  - **Microsoft Entra ID groups**: registered by object id. Membership is not edited here: each Entra sign-in (`agentplaybooks login --entra`, `POST /api/auth/entra`) copies the ID token's `groups` claim, and a later sign-in that no longer lists the group ends the membership. A token with no `groups` claim, or one that reports overage, drops that user's Entra-derived memberships at once (local groups are untouched). A membership counts for `ENTRA_GROUP_MAX_AGE_HOURS` (default 168) after the sign-in that confirmed it, so someone removed in Entra who never signs in again still loses access. User API keys and sessions of a member work alike.
- Offboarding (`revoke_account_credentials`) leaves the API keys and certificate clients of a playbook with co-owners active. They pause while the primary owner's account is disabled, since a playbook key acts for the primary owner, and work again once a co-owner takes over. An account that is primary owner of a co-owned playbook cannot be deleted until it hands the playbook over.
- Editors can update playbook content, personas, skills, MCP servers, attachments, canvas, and memory.
- Editors may manage secrets and inspect API-key metadata through authorized application endpoints. API-key creation, rotation and revocation, collaborator management, visibility and deletion remain with the owners.
- Auditors can read/export/verify audit logs and playbook metadata. They cannot read secret values or mutate anything.
- Invitations use a one-time random token, stored only as a SHA-256 hash, and expire after 72 hours.

### Implementation Details

- **Database**:
    - `playbooks` table: `visibility` (enum: public, private, unlisted).
    - `api_keys` table: `role` (text/enum: viewer, coworker, proposer, admin, auditor).
- **API Headers**:
    - `Authorization: Bearer apb_<key>` used for API access.
    - `validateApiKey` checks the key's role against the requested operation.

## Migration Guide

- Existing public playbooks (`is_public = true`) are migrated to `visibility = 'public'`.
- Existing private playbooks are migrated to `visibility = 'private'`.
- Existing API keys default to `viewer` role unless manually updated.
