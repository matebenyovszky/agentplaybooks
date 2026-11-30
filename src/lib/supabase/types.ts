// Auto-generated types will be here
// For now, define manually based on our schema
import type { PortableSnapshot } from "@/lib/portable-snapshot";

/** MCP tool annotation hints introspected by clients and Glama TDQS. */
export type McpToolAnnotations = {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
};

export type McpTool = {
  name: string;
  /**
   * Human-readable label, shown wherever a client lists tools for a person
   * rather than for a model. The MCP spec has clients prefer `title`, fall back
   * to `annotations.title`, then to `name` — so setting this one field covers
   * every client that knows about titles at all, and older ones keep showing
   * `name` exactly as before.
   *
   * The Claude Connectors Directory requires it: a tool without a title is
   * flagged in the submission portal and has to be fixed on the server before
   * the connector can be submitted.
   */
  title?: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  annotations?: McpToolAnnotations;
  securitySchemes?: Array<{ type: "oauth2"; scopes: string[] } | { type: "noauth" }>;
  _meta?: Record<string, unknown>;
};

export type McpResource = {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
};



export type PlaybooksRow = {
  id: string;
  user_id: string;
  publisher_id: string | null; // -> profiles.id (publisher/author profile)
  guid: string;
  name: string;
  description: string | null;
  config: Record<string, unknown>;
  visibility: 'public' | 'private' | 'unlisted';
  star_count: number;
  tags: string[];
  // 1 Playbook = 1 Persona (embedded into playbooks table)
  persona_name: string | null;
  persona_system_prompt: string | null;
  persona_metadata: Record<string, unknown> | null;
  // Always-on project instructions (AGENTS.md / CLAUDE.md content). The persona
  // says who the agent is; this says how this project works.
  instructions: string | null;
  created_at: string;
  updated_at: string;
};

export type PlaybooksInsert = Partial<PlaybooksRow>;
export type PlaybooksUpdate = Partial<PlaybooksRow>;

export type PlaybookSnapshotsRow = {
  id: string;
  playbook_id: string | null;
  playbook_guid: string;
  playbook_name: string;
  owner_user_id: string;
  created_by: string | null;
  digest: string;
  snapshot: PortableSnapshot;
  file_count: number;
  size_bytes: number;
  created_at: string;
};
export type PlaybookSnapshotsInsert = Omit<PlaybookSnapshotsRow, "id" | "created_at">;
export type PlaybookSnapshotsUpdate = never;

export type PlaybookStarsRow = {
  id: string;
  playbook_id: string;
  user_id: string;
  created_at: string;
};

export type PlaybookStarsInsert = Partial<PlaybookStarsRow>;
export type PlaybookStarsUpdate = Partial<PlaybookStarsRow>;

export type PlaybookCollaboratorsRow = {
  id: string;
  playbook_id: string;
  /** The person, once an invite is accepted. Null on a pending invite and on a group share. */
  user_id: string | null;
  /** A group share (access_groups.id): active at once, editor or auditor only. */
  group_id: string | null;
  invited_by: string;
  /** Null on a group share. */
  invite_token_hash: string | null;
  /** Null on a group share. */
  invite_expires_at: string | null;
  accepted_at: string | null;
  created_at: string;
  /** `editor` (default), `owner` (co-owner) or `auditor`. Missing on rows written before the compliance migration. */
  role: "owner" | "editor" | "auditor";
};

export type PlaybookCollaboratorsInsert = Partial<PlaybookCollaboratorsRow>;
export type PlaybookCollaboratorsUpdate = Partial<PlaybookCollaboratorsRow>;

/** A group a playbook can be shared with; see 20261130120000_playbook_group_sharing.sql. */
export type AccessGroupsRow = {
  id: string;
  name: string;
  /** local: members managed in the app. entra: a Microsoft Entra ID group. */
  source: "local" | "entra";
  /** The Entra group's object id (lower case); null for a local group. */
  external_id: string | null;
  created_by: string | null;
  created_at: string;
};
export type AccessGroupsInsert = Partial<AccessGroupsRow>;
export type AccessGroupsUpdate = Partial<AccessGroupsRow>;

export type AccessGroupMembersRow = {
  group_id: string;
  user_id: string;
  /** May manage a local group's members and name. */
  is_manager: boolean;
  added_by: string | null;
  /** When the membership was last confirmed (Entra: last sign-in that listed the group). */
  synced_at: string;
};
export type AccessGroupMembersInsert = Partial<AccessGroupMembersRow>;
export type AccessGroupMembersUpdate = Partial<AccessGroupMembersRow>;

/**
 * Persona type (logical model)
 *
 * Note: Personas are no longer stored in a `personas` table.
 * We keep this type for UI/API compatibility, but the data is stored
 * in `playbooks.persona_*` columns (1 playbook = 1 persona).
 */
export type Persona = {
  // We use the playbook ID as the persona ID (singleton persona per playbook).
  id: string;
  playbook_id: string;
  name: string;
  system_prompt: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type SkillsRow = {
  id: string;
  playbook_id: string;
  publisher_id: string | null; // -> profiles.id (can differ from playbook publisher)
  name: string;
  description: string | null;
  content: string | null; // Full markdown content (SKILL.md body)
  licence: string | null; // License information (e.g., MIT, Apache 2.0)
  created_at: string;
  priority: number | null;
};

export type SkillsInsert = Partial<SkillsRow>;
export type SkillsUpdate = Partial<SkillsRow>;

export type MCPServersRow = {
  id: string;
  playbook_id: string;
  publisher_id: string | null; // -> profiles.id (can differ from playbook publisher)
  name: string;
  description: string | null;
  tools: McpTool[];
  resources: McpResource[];
  transport_type?: "stdio" | "http" | "sse" | "openapi" | null;
  transport_config?: Record<string, unknown>;
  created_at: string;
};

/**
 * One playbook audit event — a federated MCP call or a secrets vault operation.
 *
 * `denied` is a refused attempt; `error` is an authorized one that failed.
 * A row never holds a secret value, a full outbound URL, or an API key —
 * see supabase/migrations/20260819_audit_logs_secrets.sql.
 */
export type AuditLogRow = {
  id: string;
  playbook_id: string;
  /** NULL for vault operations, which have no federated server. */
  mcp_server_id: string | null;
  /** A federated operation (`tools/call`, …) or a vault one (`secret.use`, …). */
  operation: string;
  /** The federated target, or the destination *host* of a `secret.use`. */
  target: string | null;
  status: "success" | "denied" | "error";
  latency_ms: number;
  /** A short code, never a message. */
  error_code: string | null;
  actor_type: "owner" | "api_key" | "mtls" | "anonymous" | "system" | "auditor" | null;
  /** A user id, or an API key prefix. */
  actor_id: string | null;
  /** Which secret a `secret.*` row is about; by name, so a delete survives. */
  secret_name: string | null;
  request_id: string | null;
  created_at: string;
  /** SHA-256 hex of the previous row in this playbook's chain, or 64 zeros. */
  prev_hash: string | null;
  /** SHA-256 hex of the canonical JSON of this row (including prev_hash). */
  hash: string | null;
};

export type AuditChainCheckpointRow = {
  id: string;
  playbook_id: string;
  anchor_hash: string;
  purged_through: string;
  purged_through_id: string | null;
  purged_count: number;
  created_at: string;
};

export type MCPServersInsert = Partial<MCPServersRow>;
export type MCPServersUpdate = Partial<MCPServersRow>;

export type CanvasSection = {
  id: string;
  heading: string;
  level: number;
  content: string;
  locked_by: string | null;
  locked_at: string | null;
};

export type CanvasRow = {
  id: string;
  playbook_id: string;
  run_id: string;
  name: string;
  slug: string;
  content: string;
  sections: CanvasSection[];
  metadata: Record<string, unknown>;
  sort_order: number;
  version: number;
  created_at: string;
  updated_at: string;
};

export type CanvasInsert = Partial<CanvasRow>;
export type CanvasUpdate = Partial<CanvasRow>;

export type MemoryTier = 'working' | 'contextual' | 'longterm';
export type RetentionPolicy = 'permanent' | 'session' | 'auto';
export type MemoryType = 'flat' | 'hierarchical';
export type MemoryStatus = 'pending' | 'running' | 'completed' | 'failed' | 'blocked';

export type PlaybookRunsRow = {
  id: string;
  playbook_id: string;
  created_by: string | null;
  name: string;
  status: "active" | "completed" | "archived";
  context: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type PlaybookRunsInsert = Partial<PlaybookRunsRow>;
export type PlaybookRunsUpdate = Partial<PlaybookRunsRow>;

export type MemoriesRow = {
  id: string;
  playbook_id: string;
  key: string;
  value: Record<string, unknown>;
  tags: string[];
  description: string | null;
  updated_at: string;
  // RLM (Recursive Language Model) fields for hierarchical memory
  memory_at: string;
  is_archived: boolean;
  tier: MemoryTier;                    // Memory hierarchy level
  parent_key: string | null;           // For hierarchical organization
  priority: number;                    // Importance (1-100)
  access_count: number;                // Usage tracking
  last_accessed_at: string | null;     // For working memory promotion
  summary: string | null;              // Compressed representation
  source_task_id: string | null;       // Link to originating sub-task
  retention_policy: RetentionPolicy | null;
  // Hierarchical graph memory fields
  memory_type: MemoryType;              // flat (simple) or hierarchical (task graph)
  status: MemoryStatus | null;          // Task status for hierarchical memories
  metadata: Record<string, unknown>;    // Flexible graph data (dependencies, edges, progress)
};

export type MemoriesInsert = Partial<MemoriesRow>;
export type MemoriesUpdate = Partial<MemoriesRow>;

export type ApiKeysRow = {
  id: string;
  playbook_id: string;
  key_hash: string;
  key_prefix: string;

  name: string | null;
  role: 'viewer' | 'coworker' | 'proposer' | 'admin' | 'auditor';
  permissions: string[];
  last_used_at: string | null;
  expires_at: string | null;
  rotated_at: string | null;
  is_active: boolean;
  created_at: string;
};

export type ApiKeysInsert = Partial<ApiKeysRow>;
export type ApiKeysUpdate = Partial<ApiKeysRow>;

// User-level API Keys (work across all user's playbooks)
export type UserApiKeysRow = {
  id: string;
  user_id: string;
  key_hash: string;
  key_prefix: string;
  name: string | null;
  permissions: string[];
  last_used_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
};

export type UserApiKeysInsert = Partial<UserApiKeysRow>;
export type UserApiKeysUpdate = Partial<UserApiKeysRow>;

// Public types removed - all items now belong to playbooks
// Skills and MCP servers from public playbooks form the marketplace

// ===================
// SKILL ATTACHMENTS (Secure file storage)
// ===================

export const ALLOWED_FILE_TYPES = [
  'typescript',
  'javascript',
  'python',
  'go',
  'rust',
  'sql',
  'markdown',
  'json',
  'yaml',
  'text',
  'cursorrules',
  'shell'
] as const;

export type AttachmentFileType = typeof ALLOWED_FILE_TYPES[number];

// File extension to type mapping
export const FILE_EXTENSION_MAP: Record<string, AttachmentFileType> = {
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.py': 'python',
  '.go': 'go',
  '.rs': 'rust',
  '.sql': 'sql',
  '.md': 'markdown',
  '.mdx': 'markdown',
  '.json': 'json',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.txt': 'text',
  '.cursorrules': 'cursorrules',
  '.sh': 'shell',
  '.bash': 'shell',
  '.zsh': 'shell',
};

export type SkillAttachmentsRow = {
  id: string;
  skill_id: string;
  filename: string;
  file_type: AttachmentFileType;
  language: string | null;
  description: string | null;
  content: string;
  size_bytes: number;
  created_at: string;
  updated_at: string;
};

export type SkillAttachmentsInsert = Omit<SkillAttachmentsRow, 'id' | 'created_at' | 'updated_at'>;
export type SkillAttachmentsUpdate = Partial<Omit<SkillAttachmentsRow, 'id' | 'skill_id' | 'created_at'>>;

// Security limits
// Mirrored by CHECK constraints on skill_attachments: `max_file_size`,
// `safe_filename`, and the `check_attachment_limit` trigger. Raising a number
// here without the matching migration produces an upload the API accepts and
// the database then rejects.
export const ATTACHMENT_LIMITS = {
  MAX_FILE_SIZE: 262144, // 256KB
  MAX_FILES_PER_SKILL: 25,
  MAX_FILENAME_LENGTH: 100,
} as const;

// ===================
// PROFILES (User display info & publishers)
// ===================

export type ProfilesRow = {
  id: string;
  auth_user_id: string | null;
  display_name: string;
  avatar_svg: string | null;
  website_url: string | null;
  description: string | null;
  is_verified: boolean;
  is_virtual: boolean;
  created_at: string;
  updated_at: string;
};

export type ProfilesInsert = Omit<ProfilesRow, 'created_at'>;
export type ProfilesUpdate = Partial<Omit<ProfilesRow, 'id' | 'auth_user_id' | 'created_at'>>;

// ===================
// SECRETS (Encrypted credential store)
// ===================

export const SECRET_CATEGORIES = [
  'api_key',
  'password',
  'token',
  'certificate',
  'connection_string',
  'general',
] as const;

export type SecretCategory = typeof SECRET_CATEGORIES[number];

export type SecretClientsRow = {
  id: string;
  playbook_id: string;
  name: string;
  certificate_sha256: string;
  secret_names: string[];
  is_active: boolean;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
};

export type SecretsRow = {
  id: string;
  playbook_id: string;
  name: string;
  description: string | null;
  encrypted_value: string;
  iv: string;
  auth_tag: string;
  category: SecretCategory;
  rotated_at: string | null;
  expires_at: string | null;
  last_used_at: string | null;
  use_count: number;
  allow_api_key_reveal: boolean;
  /**
   * Optional hostname allow-list for outbound use of this secret.
   * NULL/empty means any destination (the historical behaviour).
   */
  allowed_hosts: string[] | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type SecretsInsert = Omit<SecretsRow, 'id' | 'use_count' | 'created_at' | 'updated_at' | 'rotated_at' | 'last_used_at' | 'allowed_hosts'> & {
  rotated_at?: string | null;
  last_used_at?: string | null;
  // Optional on insert: an unset allow-list keeps the previous behaviour.
  allowed_hosts?: string[] | null;
};
export type SecretsUpdate = Partial<Omit<SecretsRow, 'id' | 'playbook_id' | 'created_at'>>;

// What the API returns (never includes raw encrypted data)
export type SecretMetadata = {
  id: string;
  playbook_id: string;
  name: string;
  description: string | null;
  category: SecretCategory;
  rotated_at: string | null;
  expires_at: string | null;
  last_used_at: string | null;
  use_count: number;
  allow_api_key_reveal: boolean;
  allowed_hosts: string[];
  created_at: string;
  updated_at: string;
};

/**
 * Vault operations, as they appear in `audit_logs.operation`.
 *
 * Namespaced so one table and one endpoint can carry federated calls and vault
 * events side by side, and so a third kind of event needs no migration.
 */
export const SECRET_AUDIT_OPERATIONS = [
  'secret.create',
  'secret.rotate',
  'secret.update',
  'secret.delete',
  'secret.reveal',
  'secret.use',
  'secret.list',
  'secret.client_create',
  'secret.client_revoke',
  // A consent flow completed server-side: the client secret went out and the
  // refresh token came back, neither ever reaching the caller.
  'secret.oauth_exchange',
] as const;

export const AUDIT_TRAIL_OPERATIONS = [
  'audit.retention_purge',
] as const;

export type SecretAuditOperation = typeof SECRET_AUDIT_OPERATIONS[number];

/** `denied` is a refused attempt; `error` is an authorized one that failed. */
export type AuditStatus = 'success' | 'denied' | 'error';

export type AuditActorType = 'owner' | 'api_key' | 'mtls' | 'anonymous' | 'system' | 'auditor';

// Known publisher IDs
export const PUBLISHER_IDS = {
  AGENT_PLAYBOOKS: '00000000-0000-0000-0000-000000000001',
  ANTHROPIC: 'a0000000-0000-0000-0000-000000000001',
} as const;

export interface Database {
  public: {
    Tables: {
      playbooks: {
        Row: PlaybooksRow;
        Insert: PlaybooksInsert;
        Update: PlaybooksUpdate;
        Relationships: [];
      };
      playbook_stars: {
        Row: PlaybookStarsRow;
        Insert: PlaybookStarsInsert;
        Update: PlaybookStarsUpdate;
        Relationships: [];
      };
      playbook_snapshots: {
        Row: PlaybookSnapshotsRow;
        Insert: PlaybookSnapshotsInsert;
        Update: PlaybookSnapshotsUpdate;
        Relationships: [];
      };
      playbook_collaborators: {
        Row: PlaybookCollaboratorsRow;
        Insert: PlaybookCollaboratorsInsert;
        Update: PlaybookCollaboratorsUpdate;
        Relationships: [];
      };
      access_groups: {
        Row: AccessGroupsRow;
        Insert: AccessGroupsInsert;
        Update: AccessGroupsUpdate;
        Relationships: [];
      };
      access_group_members: {
        Row: AccessGroupMembersRow;
        Insert: AccessGroupMembersInsert;
        Update: AccessGroupMembersUpdate;
        Relationships: [];
      };
      skills: {
        Row: SkillsRow;
        Insert: SkillsInsert;
        Update: SkillsUpdate;
        Relationships: [];
      };
      mcp_servers: {
        Row: MCPServersRow;
        Insert: MCPServersInsert;
        Update: MCPServersUpdate;
        Relationships: [];
      };
      audit_logs: {
        Row: AuditLogRow;
        Insert: Partial<AuditLogRow> & Pick<AuditLogRow, "playbook_id" | "operation" | "status">;
        Update: Partial<Omit<AuditLogRow, "id" | "created_at">>;
        Relationships: [];
      };
      audit_chain_checkpoints: {
        Row: AuditChainCheckpointRow;
        Insert: Omit<AuditChainCheckpointRow, "id" | "created_at">;
        Update: never;
        Relationships: [];
      };
      canvas: {
        Row: CanvasRow;
        Insert: CanvasInsert;
        Update: CanvasUpdate;
        Relationships: [];
      };
      playbook_runs: {
        Row: PlaybookRunsRow;
        Insert: PlaybookRunsInsert;
        Update: PlaybookRunsUpdate;
        Relationships: [];
      };
      memories: {
        Row: MemoriesRow;
        Insert: MemoriesInsert;
        Update: MemoriesUpdate;
        Relationships: [];
      };
      api_keys: {
        Row: ApiKeysRow;
        Insert: ApiKeysInsert;
        Update: ApiKeysUpdate;
        Relationships: [];
      };
      user_api_keys: {
        Row: UserApiKeysRow;
        Insert: UserApiKeysInsert;
        Update: UserApiKeysUpdate;
        Relationships: [];
      };
      skill_attachments: {
        Row: SkillAttachmentsRow;
        Insert: SkillAttachmentsInsert;
        Update: SkillAttachmentsUpdate;
        Relationships: [];
      };
      profiles: {
        Row: ProfilesRow;
        Insert: ProfilesInsert;
        Update: ProfilesUpdate;
        Relationships: [];
      };
      secrets: {
        Row: SecretsRow;
        Insert: SecretsInsert;
        Update: SecretsUpdate;
        Relationships: [];
      };
      secret_clients: {
        Row: SecretClientsRow;
        Insert: Pick<SecretClientsRow, 'playbook_id' | 'name' | 'certificate_sha256' | 'secret_names'> & Partial<SecretClientsRow>;
        Update: Partial<SecretClientsRow>;
        Relationships: [];
      };
    };
    Views: Record<string, { Row: Record<string, unknown>; Relationships: [] }>;
    Functions: Record<string, { Args: Record<string, unknown> | never; Returns: unknown }>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

// Convenience types
export type Playbook = Database["public"]["Tables"]["playbooks"]["Row"];
export type PlaybookStar = Database["public"]["Tables"]["playbook_stars"]["Row"];
export type PlaybookCollaborator = Database["public"]["Tables"]["playbook_collaborators"]["Row"];
export type AccessGroup = Database["public"]["Tables"]["access_groups"]["Row"];
export type AccessGroupMember = Database["public"]["Tables"]["access_group_members"]["Row"];
export type Skill = Database["public"]["Tables"]["skills"]["Row"];
export type MCPServer = Database["public"]["Tables"]["mcp_servers"]["Row"];
export type Canvas = Database["public"]["Tables"]["canvas"]["Row"];
export type PlaybookRun = Database["public"]["Tables"]["playbook_runs"]["Row"];
export type Memory = Database["public"]["Tables"]["memories"]["Row"];
export type ApiKey = Database["public"]["Tables"]["api_keys"]["Row"];
export type UserApiKey = Database["public"]["Tables"]["user_api_keys"]["Row"];
export type SkillAttachment = Database["public"]["Tables"]["skill_attachments"]["Row"];
export type Secret = Database["public"]["Tables"]["secrets"]["Row"];

// Legacy: PublicSkill and PublicMCPServer types removed
// Use Skill and MCPServer types - public items come from public playbooks

// Extended types for Explore page
export interface PublicPlaybook extends Playbook {
  personas_count: number;
  skills_count: number;
  mcp_servers_count: number;
  author_email?: string;
  is_starred?: boolean;
  user_id: string; // Owner/creator ID for permission checks
}
