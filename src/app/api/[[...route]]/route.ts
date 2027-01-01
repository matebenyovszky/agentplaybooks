import { API_VERSION } from "@/lib/api-contract";
import { runWithAuditRequest } from "@/lib/audit-context";
import { publicTransportConfig } from "@/lib/mcp/public-transport-config";
import { configReferencesSecrets, SECRET_ROUTING_DENIED, userMayRouteSecrets } from "@/app/api/_shared/federation-secrets";
import { Hono } from "hono";
import type { Context } from "hono";
import { handle } from "@hono/vercel";
import { cors } from "hono/cors";
import type {
  Playbook,
  Skill,
  MCPServer,
  ProfilesRow,
  Persona,
  PlaybooksUpdate,
  SkillsUpdate,
  MCPServersUpdate,
  SkillAttachmentsUpdate,
  MemoriesUpdate,
} from "@/lib/supabase/types";
import { ATTACHMENT_LIMITS, ALLOWED_FILE_TYPES } from "@/lib/supabase/types";
import {
  validateAttachment,
  validateFilename,
  validateContent
} from "@/lib/attachment-validator";
import { isSafeSkillFile } from "@/lib/skill-markdown";
import { hashApiKey, generateApiKey, getKeyPrefix } from "@/lib/utils";
import {
  getAuthenticatedUser as getAuthenticatedUserFromRequest,
  getUserFromAuthOrApiKey as getUserFromAuthOrApiKeyFromRequest,
  validateApiKey,
} from "@/app/api/_shared/auth";
import { getServiceSupabase, getSupabase } from "@/app/api/_shared/supabase";
import { readJson, resolveAllowedOrigins } from "@/app/api/_shared/hono";
import { checkPlaybookWriteAccess, getPlaybookAccessRole, resolvePlaybookId } from "@/app/api/_shared/guards";
import { buildPlaybookUpdate } from "@/lib/playbook-access";
import { playbookViewForRole, roleMayWrite } from "@/lib/audit-access";
import { validateAgentSkillDescription, validateAgentSkillName } from "@/lib/agent-skills";
import { demonstrationsError, recordingError } from "@/lib/demonstrations";
import { bundleError } from "@/lib/skill-bundle";
import { DEFAULT_USER_API_KEY_PERMISSIONS } from "@/lib/user-api-key-permissions";
import {
  PLAYBOOK_API_KEY_ROLES,
  playbookApiKeyPermissionsForRole,
} from "@/lib/playbook-api-key-roles";
import {
  createPlaybook,
  forkPlaybook,
  getPublisherIdForAuthUser,
  listAccessiblePlaybooks,
  parseCreatePlaybookInput,
} from "@/lib/repositories/playbooks";
import { projectPlaybookToolsForUser } from "@/app/api/_shared/playbook-tools";
import { operationPathsFromTools } from "@/app/api/_shared/operation-openapi";
import { ACCOUNT_TOOLS } from "@/app/api/_shared/account-tools";
import { searchMemories } from "@/app/api/_shared/memory";
import { MEMORY_SEARCH_PARAMETERS, memoryWriteFields, parseMemorySearch } from "@/lib/memory";

/**
 * Roles a playbook API key can hold, mirroring the api_keys_role_check
 * constraint. Kept here so an unknown role is refused with a clear 400 rather
 * than reaching the database as a constraint violation.
 */
const API_KEY_ROLES = PLAYBOOK_API_KEY_ROLES;

// Types
type Bindings = {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
};

type Variables = {
  user: { id: string } | null;
};


type AppContext = Context<{ Bindings: Bindings; Variables: Variables }>;

type PersonaSource = Pick<
  Playbook,
  "id" | "persona_name" | "persona_system_prompt" | "persona_metadata" | "created_at"
>;

type PlaybookWithCounts = Playbook & {
  skills?: Array<{ count: number }>;
  mcp_servers?: Array<{ count: number }>;
};

type ProfileSummary = Pick<
  ProfilesRow,
  "id" | "display_name" | "avatar_svg" | "website_url" | "is_verified" | "is_virtual"
>;

type SkillWithPlaybookAccess = Skill & { playbooks?: { visibility?: 'public' | 'private' | 'unlisted'; user_id?: string } };
type SkillWithPlaybookOwner = Skill & { playbooks?: { user_id?: string } };
type SkillWithPlaybook = Skill & {
  playbook?: { id?: string; guid?: string; name?: string; visibility?: 'public' | 'private' | 'unlisted'; user_id?: string };
};

type MCPServerWithPlaybook = MCPServer & {
  playbook?: { id?: string; guid?: string; name?: string; visibility?: 'public' | 'private' | 'unlisted'; user_id?: string };
};

type StarredPlaybookRow = { playbooks?: Playbook | null };

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>().basePath("/api");

// Database writes made while handling this request are attributed to the
// caller the handler authenticates (see src/lib/audit-context.ts).
app.use("*", (c, next) => runWithAuditRequest(c.req.raw, next));

// CORS middleware. Same allow-list as the other API apps, so a self-hosted
// instance's ALLOWED_ORIGINS also governs this catch-all route.
app.use("*", cors({
  origin: (origin) => {
    const allowedOrigins = resolveAllowedOrigins();
    if (!origin) return allowedOrigins[0];
    if (allowedOrigins.includes(origin)) return origin;
    if (process.env.NODE_ENV === "development" && origin.startsWith("http://localhost")) return origin;
    return null as unknown as string;
  },
  allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization", "X-API-Key"],
  credentials: true,
  maxAge: 86400,
}));

// Security headers
app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
});

// Session auth and Supabase client construction live in `_shared` so this file
// and the standalone route handlers cannot drift apart. These are thin
// context-shaped wrappers over that single implementation.
async function getAuthenticatedUser(c: AppContext): Promise<{ id: string } | null> {
  return getAuthenticatedUserFromRequest(c.req.raw);
}

async function requireAuth(c: AppContext): Promise<{ id: string } | null> {
  return getAuthenticatedUser(c);
}


// Helper: may the user act as an owner (primary owner or co-owner)?
async function checkPlaybookOwnership(userId: string, playbookId: string): Promise<boolean> {
  try {
    return (await getPlaybookAccessRole(userId, playbookId)) === "owner";
  } catch {
    return false;
  }
}

// Helper: 1 Playbook = 1 Persona (persona stored on playbooks table)
function playbookToPersona(playbook: PersonaSource): Persona {
  return {
    id: playbook.id,
    playbook_id: playbook.id,
    name: playbook.persona_name || "Assistant",
    system_prompt: playbook.persona_system_prompt || "You are a helpful AI assistant.",
    metadata: playbook.persona_metadata ?? {},
    created_at: playbook.created_at,
  };
}

// Helper: Get user from either JWT auth or User API key
async function getUserFromAuthOrApiKey(c: AppContext, requiredPermission: string): Promise<{ id: string } | null> {
  return getUserFromAuthOrApiKeyFromRequest(c.req.raw, requiredPermission);
}

// ============================================
// AUTHENTICATED PLAYBOOK CRUD (requires login)
// ============================================

// ------------------------------------------
// NOTE: /api/playbooks routes are now handled
// in src/app/api/playbooks/route.ts
// ------------------------------------------

// POST /api/playbooks - Create new playbook

// ------------------------------------------
// NOTE: POST /api/playbooks is now handled
// in src/app/api/playbooks/route.ts
// ------------------------------------------

// GET /api/playbooks/:guid - Get playbook (public or owned)

// ------------------------------------------
// NOTE: /api/playbooks/:guid is now handled
// in src/app/api/playbooks/[guid]/route.ts
// ------------------------------------------

// PUT /api/playbooks/:id - Update playbook

// ------------------------------------------
// NOTE: PUT /api/playbooks/:id is now handled
// in src/app/api/playbooks/[guid]/route.ts
// ------------------------------------------

// DELETE /api/playbooks/:id - Delete playbook

// ------------------------------------------
// NOTE: DELETE /api/playbooks/:id is now handled
// in src/app/api/playbooks/[guid]/route.ts
// ------------------------------------------

// ============================================

// ============================================
// PERSONAS CRUD (authenticated)
// ============================================

// GET /api/playbooks/:id/personas - List personas (supports both UUID and GUID)
app.get("/playbooks/:id/personas", async (c) => {
  const user = await getAuthenticatedUser(c);
  const idOrGuid = c.req.param("id");
  const supabase = getServiceSupabase();

  // Check if it's a UUID or GUID
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrGuid);

  // Find playbook by ID or GUID
  let query = supabase
    .from("playbooks")
    .select("id, user_id, visibility, created_at, persona_name, persona_system_prompt, persona_metadata");

  if (isUuid) {
    query = query.eq("id", idOrGuid);
  } else {
    query = query.eq("guid", idOrGuid);
  }

  const { data: playbook } = await query.single();

  if (!playbook) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  // Must be public/unlisted or accessible to the current user.
  const hasAccess = user ? await checkPlaybookWriteAccess(user.id, playbook.id) : false;
  if (!['public', 'unlisted'].includes(playbook.visibility) && !hasAccess) {
    return c.json({ error: "Forbidden" }, 403);
  }

  // 1 playbook = 1 persona (singleton)
  return c.json([playbookToPersona(playbook)]);
});

// POST /api/playbooks/:id/personas
app.post("/playbooks/:id/personas", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c);
  const { name, system_prompt, metadata } = body;

  if (!name || !system_prompt) {
    return c.json({ error: "Name and system_prompt are required" }, 400);
  }

  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("playbooks")
    .update({
      persona_name: name,
      persona_system_prompt: system_prompt,
      persona_metadata: metadata || {},
    })
    .eq("id", playbookId)
    .select("id, created_at, persona_name, persona_system_prompt, persona_metadata")
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(playbookToPersona(data), 201);
});

// PUT /api/playbooks/:id/personas/:pid
app.put("/playbooks/:id/personas/:pid", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const personaId = c.req.param("pid");

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }
  // Persona is a singleton; we use playbookId as personaId
  if (personaId !== playbookId) {
    return c.json({ error: "Persona not found" }, 404);
  }

  const body = await readJson(c);
  const { name, system_prompt, metadata } = body;

  const supabase = getServiceSupabase();

  const updateData: PlaybooksUpdate = {};
  if (name !== undefined) updateData.persona_name = name;
  if (system_prompt !== undefined) updateData.persona_system_prompt = system_prompt;
  if (metadata !== undefined) updateData.persona_metadata = metadata;

  const { data, error } = await supabase
    .from("playbooks")
    .update(updateData)
    .eq("id", playbookId)
    .select("id, created_at, persona_name, persona_system_prompt, persona_metadata")
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(playbookToPersona(data));
});

// DELETE /api/playbooks/:id/personas/:pid
app.delete("/playbooks/:id/personas/:pid", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const personaId = c.req.param("pid");

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }
  if (personaId !== playbookId) {
    return c.json({ error: "Persona not found" }, 404);
  }

  const supabase = getServiceSupabase();

  const { error } = await supabase
    .from("playbooks")
    .update({
      persona_name: "Assistant",
      persona_system_prompt: "You are a helpful AI assistant.",
      persona_metadata: {},
    })
    .eq("id", playbookId);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// ============================================
// SKILLS CRUD (authenticated)
// ============================================

// GET /api/playbooks/:id/skills - List skills (supports both UUID and GUID)
app.get("/playbooks/:id/skills", async (c) => {
  const user = await getAuthenticatedUser(c);
  const idOrGuid = c.req.param("id");
  const supabase = getServiceSupabase();

  // Check if it's a UUID or GUID
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrGuid);

  // Find playbook by ID or GUID
  let query = supabase
    .from("playbooks")
    .select("id, user_id, visibility");

  if (isUuid) {
    query = query.eq("id", idOrGuid);
  } else {
    query = query.eq("guid", idOrGuid);
  }

  const { data: playbook } = await query.single();

  if (!playbook) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  // Public playbooks are readable by anyone; private playbooks require owner/editor access.
  const hasAccess = user ? await checkPlaybookWriteAccess(user.id, playbook.id) : false;
  if (!['public', 'unlisted'].includes(playbook.visibility) && !hasAccess) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const { data, error } = await supabase
    .from("skills")
    .select("id, name, description, definition, examples, priority")
    .eq("playbook_id", playbook.id)
    .order("priority", { ascending: false });

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data || []);
});

// POST /api/playbooks/:id/skills
app.post("/playbooks/:id/skills", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c);
  const { name, description, content, licence } = body;

  const nameError = validateAgentSkillName(name);
  if (nameError) return c.json({ error: nameError }, 400);
  const descriptionError = validateAgentSkillDescription(description);
  if (descriptionError) return c.json({ error: descriptionError }, 400);
  const demonstrationError = demonstrationsError(content);
  if (demonstrationError) return c.json({ error: demonstrationError }, 400);
  const skillBundleError = bundleError(content);
  if (skillBundleError) return c.json({ error: skillBundleError }, 400);

  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("skills")
    .insert({
      playbook_id: playbookId,
      name,
      description: description || null,
      content: content || null,
      licence: licence || null,
    })
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data, 201);
});

// PUT /api/playbooks/:id/skills/:sid
app.put("/playbooks/:id/skills/:sid", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const skillId = c.req.param("sid");

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c);
  const { name, description, content, licence } = body;

  if (content !== undefined) {
    const demonstrationError = demonstrationsError(content);
    if (demonstrationError) return c.json({ error: demonstrationError }, 400);
    const skillBundleError = bundleError(content);
    if (skillBundleError) return c.json({ error: skillBundleError }, 400);
  }

  const supabase = getServiceSupabase();

  const updateData: SkillsUpdate = {};
  if (name !== undefined) updateData.name = name;
  if (description !== undefined) updateData.description = description;
  if (content !== undefined) updateData.content = content;
  if (licence !== undefined) updateData.licence = licence;

  const { data, error } = await supabase
    .from("skills")
    .update(updateData)
    .eq("id", skillId)
    .eq("playbook_id", playbookId)
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// DELETE /api/playbooks/:id/skills/:sid
app.delete("/playbooks/:id/skills/:sid", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const skillId = c.req.param("sid");

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const supabase = getServiceSupabase();

  const { error } = await supabase
    .from("skills")
    .delete()
    .eq("id", skillId)
    .eq("playbook_id", playbookId);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// ============================================
// PUBLIC SKILLS & PERSONAS ENDPOINTS (read-only for public playbooks)
// ============================================

// NOTE: GET /api/playbooks/:guid/skills is handled by the :id route above (supports both UUID and GUID)

// NOTE: GET /api/playbooks/:guid/skills/:skillId is handled by the :id route in SKILLS CRUD section

// NOTE: GET /api/playbooks/:guid/personas is handled by the :id route in PERSONAS CRUD section

// ============================================
// API KEYS MANAGEMENT (authenticated owner only)
// ============================================

// GET /api/playbooks/:id/api-keys - List API keys for playbook
app.get("/playbooks/:id/api-keys", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  c.header("Cache-Control", "no-store");
  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("api_keys")
    .select("id, key_prefix, name, role, permissions, last_used_at, expires_at, rotated_at, is_active, created_at")
    .eq("playbook_id", playbookId)
    .order("created_at", { ascending: false });

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data || []);
});

// POST /api/playbooks/:id/api-keys - Create new API key (returns plain key ONCE)
app.post("/playbooks/:id/api-keys", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));

  if (!(await checkPlaybookOwnership(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c).catch(() => ({}));
  const { name, role, permissions, expires_at } = body;

  // The role is what actually gates a key, so a request asking for one must
  // either get it or be told why not. Dropping it silently left every key on
  // the column default — a caller who picked "coworker" got a viewer.
  if (role !== undefined && !API_KEY_ROLES.includes(role)) {
    return c.json(
      { error: `Invalid role '${role}'. Expected one of: ${API_KEY_ROLES.join(", ")}.` },
      400
    );
  }

  // Generate the API key
  const plainKey = generateApiKey();
  const keyHash = await hashApiKey(plainKey);
  const keyPrefix = getKeyPrefix(plainKey);

  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("api_keys")
    .insert({
      playbook_id: playbookId,
      key_hash: keyHash,
      key_prefix: keyPrefix,
      name: name || null,
      role: role || "viewer",
      permissions: permissions || playbookApiKeyPermissionsForRole(role || "viewer"),
      expires_at: expires_at || null,
      is_active: true,
    })
    .select("id, key_prefix, name, role, permissions, expires_at, is_active, created_at")
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  // Return the plain key ONLY ONCE - it cannot be retrieved later!
  return c.json({
    ...data,
    key: plainKey,
    warning: "Save this key now! It will not be shown again.",
  }, 201);
});

// DELETE /api/playbooks/:id/api-keys/:kid - Revoke API key
app.delete("/playbooks/:id/api-keys/:kid", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const keyId = c.req.param("kid");

  if (!(await checkPlaybookOwnership(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const supabase = getServiceSupabase();

  const { error } = await supabase
    .from("api_keys")
    .delete()
    .eq("id", keyId)
    .eq("playbook_id", playbookId);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// PUT /api/playbooks/:id/api-keys/:kid/rotate - Regenerate API key (returns new plain key)
app.put("/playbooks/:id/api-keys/:kid/rotate", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const keyId = c.req.param("kid");

  if (!(await checkPlaybookOwnership(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const supabase = getServiceSupabase();

  // Fetch existing key to preserve name, role, permissions
  const { data: existingKey, error: fetchError } = await supabase
    .from("api_keys")
    .select("id, name, role, permissions, expires_at")
    .eq("id", keyId)
    .eq("playbook_id", playbookId)
    .single();

  if (fetchError || !existingKey) {
    return c.json({ error: "API key not found" }, 404);
  }

  // Generate new API key
  const plainKey = generateApiKey();
  const keyHash = await hashApiKey(plainKey);
  const keyPrefix = getKeyPrefix(plainKey);

  const { data, error } = await supabase
    .from("api_keys")
    .update({
      key_hash: keyHash,
      key_prefix: keyPrefix,
      rotated_at: new Date().toISOString(),
    })
    .eq("id", keyId)
    .eq("playbook_id", playbookId)
    .select("id, key_prefix, name, role, permissions, expires_at, rotated_at, is_active, created_at")
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({
    ...data,
    key: plainKey,
    warning: "Save this key now! It will not be shown again.",
  });
});

// ============================================
// USER PROFILE MANAGEMENT
// ============================================

// GET /api/user/profile - Get current user's profile
app.get("/user/profile", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error && error.code !== "PGRST116") {
    return c.json({ error: error.message }, 500);
  }

  // If no profile exists, return default
  if (!data) {
    return c.json({
      id: user.id,
      auth_user_id: user.id,
      display_name: "User",
      avatar_svg: null,
      website_url: null,
      description: null,
      is_verified: false,
      is_virtual: false,
    });
  }

  return c.json(data);
});

// PUT /api/user/profile - Update current user's profile
app.put("/user/profile", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const body = await readJson(c);
  const { display_name, avatar_svg, website_url, description } = body;

  // Validate and sanitize avatar_svg if provided
  let sanitizedSvg = avatar_svg;
  if (avatar_svg && typeof avatar_svg === "string") {
    if (avatar_svg.length > 10000) {
      return c.json({ error: "Avatar SVG too large (max 10KB)" }, 400);
    }
    const trimmed = avatar_svg.trim();
    if (!trimmed.startsWith("<svg") && !trimmed.startsWith("http")) {
      return c.json({ error: "Avatar must be SVG content or URL" }, 400);
    }
    if (trimmed.startsWith("<svg")) {
      // Strip dangerous elements/attributes from SVG
      const dangerous = /<script[\s>]/i.test(trimmed)
        || /\bon\w+\s*=/i.test(trimmed)
        || /<iframe/i.test(trimmed)
        || /<object/i.test(trimmed)
        || /<embed/i.test(trimmed)
        || /<foreignObject/i.test(trimmed)
        || /javascript:/i.test(trimmed)
        || /data:\s*text\/html/i.test(trimmed);
      if (dangerous) {
        return c.json({ error: "SVG contains disallowed content (scripts, event handlers, or embedded objects)" }, 400);
      }
      sanitizedSvg = trimmed;
    }
  }

  // Validate website_url if provided
  if (website_url && typeof website_url === "string") {
    try {
      new URL(website_url);
    } catch {
      return c.json({ error: "Invalid website URL" }, 400);
    }
  }

  const supabase = getServiceSupabase();

  // Upsert profile
  const { data, error } = await supabase
    .from("profiles")
    .upsert({
      id: user.id,
      auth_user_id: user.id,
      display_name: display_name || "User",
      avatar_svg: sanitizedSvg || null,
      website_url: website_url || null,
      description: description || null,
      is_verified: false,
      is_virtual: false,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" })
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// GET /api/profiles/:id - Get any profile by ID (public)
app.get("/profiles/:id", async (c) => {
  const id = c.req.param("id");
  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_svg, website_url, description, is_verified, is_virtual, created_at")
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return c.json({ error: "Profile not found" }, 404);
    }
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// GET /api/profiles/:id/playbooks - Get public playbooks by a profile
app.get("/profiles/:id/playbooks", async (c) => {
  const id = c.req.param("id");
  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("playbooks")
    .select(`
      id, guid, name, description, star_count, tags, created_at, persona_name,
      skills:skills(count),
      mcp_servers:mcp_servers(count)
    `)
    .eq("user_id", id)
    .eq("visibility", "public")
    .order("star_count", { ascending: false });

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  const playbookRows = (data as unknown as PlaybookWithCounts[] | null) ?? [];
  const playbooks = playbookRows.map((p) => ({
    ...p,
    personas_count: p.persona_name ? 1 : 0,
    skills_count: p.skills?.[0]?.count || 0,
    mcp_servers_count: p.mcp_servers?.[0]?.count || 0,
    skills: undefined,
    mcp_servers: undefined,
  }));

  return c.json(playbooks);
});

// ============================================
// USER API KEYS MANAGEMENT
// ============================================

// GET /api/user/api-keys - List user's API keys
app.get("/user/api-keys", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("user_api_keys")
    .select("id, key_prefix, name, permissions, last_used_at, expires_at, is_active, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data || []);
});

// POST /api/user/api-keys - Create new user API key (returns plain key ONCE)
app.post("/user/api-keys", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const body = await readJson(c).catch(() => ({}));
  const { name, permissions, expires_at } = body;

  // Generate the API key
  const plainKey = generateApiKey();
  const keyHash = await hashApiKey(plainKey);
  const keyPrefix = getKeyPrefix(plainKey);

  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("user_api_keys")
    .insert({
      user_id: user.id,
      key_hash: keyHash,
      key_prefix: keyPrefix,
      name: name || null,
      permissions: permissions || DEFAULT_USER_API_KEY_PERMISSIONS,
      expires_at: expires_at || null,
      is_active: true,
    })
    .select("id, key_prefix, name, permissions, expires_at, is_active, created_at")
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({
    ...data,
    key: plainKey,
    warning: "Save this key now! It will not be shown again.",
  }, 201);
});

// DELETE /api/user/api-keys/:kid - Revoke user API key
app.delete("/user/api-keys/:kid", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const keyId = c.req.param("kid");
  const supabase = getServiceSupabase();

  const { error } = await supabase
    .from("user_api_keys")
    .delete()
    .eq("id", keyId)
    .eq("user_id", user.id);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// PUT /api/user/api-keys/:kid/rotate - Regenerate a user API key (returns new plain key)
app.put("/user/api-keys/:kid/rotate", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const keyId = c.req.param("kid");
  const supabase = getServiceSupabase();
  const { data: existingKey, error: fetchError } = await supabase
    .from("user_api_keys")
    .select("id")
    .eq("id", keyId)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !existingKey) {
    return c.json({ error: "API key not found" }, 404);
  }

  const plainKey = generateApiKey();
  const keyHash = await hashApiKey(plainKey);
  const keyPrefix = getKeyPrefix(plainKey);
  const { data, error } = await supabase
    .from("user_api_keys")
    .update({ key_hash: keyHash, key_prefix: keyPrefix })
    .eq("id", keyId)
    .eq("user_id", user.id)
    .select("id, key_prefix, name, permissions, last_used_at, expires_at, is_active, created_at")
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({
    ...data,
    key: plainKey,
    warning: "This is the only time the new key will be shown. Store it securely.",
  });
});

// DELETE /api/user/account - Permanently delete the signed-in account and everything it owns
//
// Two deliberate frictions. Only a browser session can do this: requireAuth
// goes through getAuthenticatedUser, which ignores `Bearer apb_…`, so a leaked
// user or playbook API key cannot delete the account it belongs to. And the
// caller must type the account's email, checked here against the auth record,
// so a stray request — or an agent acting through the session — cannot get
// there by accident. The deletion itself is one database function in one
// transaction (supabase/migrations/20261010120000_delete_account.sql): the
// account is either gone completely or untouched.
app.delete("/user/account", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Sign in to delete your account. API keys cannot do this." }, 401);
  }

  const body = (await readJson(c).catch(() => null)) as { confirm_email?: unknown } | null;
  const typed = typeof body?.confirm_email === "string" ? body.confirm_email.trim().toLowerCase() : "";

  const supabase = getServiceSupabase();
  const { data: account, error: lookupError } = await supabase.auth.admin.getUserById(user.id);
  if (lookupError || !account?.user) {
    return c.json({ error: "Account not found." }, 404);
  }
  const email = (account.user.email ?? "").trim().toLowerCase();
  if (!email || typed !== email) {
    return c.json({ error: "Type your account's email address to confirm. Nothing was deleted." }, 400);
  }

  const { data: result, error } = await supabase.rpc("delete_account", { p_user_id: user.id });
  if (error?.code === "55006") {
    // The database refuses while the account is primary owner of a playbook
    // with co-owners: deleting it would delete the team's playbook.
    return c.json({ error: "You are the primary owner of playbooks that have co-owners. Make a co-owner the primary owner of each one first (Sharing tab), then delete your account. Nothing was deleted." }, 409);
  }
  if (error) {
    console.error("delete_account failed", { userId: user.id, message: error.message });
    return c.json({ error: "The account could not be deleted, and nothing was removed. Try again, or contact us through the privacy page." }, 500);
  }

  const playbooksDeleted = Number((result as { playbooks_deleted?: unknown } | null)?.playbooks_deleted ?? 0);
  return c.json({ deleted: true, playbooks_deleted: playbooksDeleted });
});

// POST /api/user/credentials/revoke-all - Deactivate every credential of the
// signed-in account: its user API keys, and the API keys and certificate
// clients of the playbooks it owns. For a lost laptop or a leaked config file;
// an operator offboarding someone uses scripts/self-host/offboard-user.sh.
// Session only: a key cannot revoke the keys that might have been stolen with it.
app.post("/user/credentials/revoke-all", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Sign in to revoke your credentials. API keys cannot do this." }, 401);
  }
  const { data, error } = await getServiceSupabase().rpc("revoke_account_credentials", { p_user_id: user.id });
  if (error) {
    console.error("revoke_account_credentials failed", { message: error.message });
    return c.json({ error: "The credentials could not be revoked. Nothing was changed." }, 500);
  }
  return c.json({ revoked: data });
});

// ============================================
// MANAGEMENT API (User API Key supported)
// These endpoints can be called with User API key for AI automation
// ============================================

// GET /api/manage/playbooks - List user's playbooks (User API key supported)
app.get("/manage/playbooks", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:read");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const playbooks = await listAccessiblePlaybooks(user.id);
    return c.json(playbooks.map((playbook) => ({
      ...playbook,
      persona_count: playbook.persona_name ? 1 : 0,
    })));
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "Failed to list playbooks" }, 500);
  }
});

// POST /api/manage/playbooks - Create playbook (User API key supported)
app.post("/manage/playbooks", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const body = await readJson(c).catch(() => null);
  const parsed = parseCreatePlaybookInput(body);
  if ("error" in parsed) return c.json({ error: parsed.error }, 400);

  try {
    const data = await createPlaybook(user.id, parsed.input);
    return c.json(data, 201);
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "Failed to create playbook" }, 500);
  }
});

// POST /api/manage/playbooks/:id/fork - Copy a readable playbook, retaining its publisher attribution
app.post("/manage/playbooks/:id/fork", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const sourceId = c.req.param("id");
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sourceId);
  const supabase = getServiceSupabase();
  let sourceQuery = supabase
    .from("playbooks")
    .select("id, user_id, publisher_id, visibility");
  sourceQuery = isUuid ? sourceQuery.eq("id", sourceId) : sourceQuery.eq("guid", sourceId);
  const { data: source, error: sourceError } = await sourceQuery.maybeSingle();

  if (sourceError) {
    return c.json({ error: sourceError.message }, 500);
  }
  if (!source) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  const accessRole = await getPlaybookAccessRole(user.id, source.id);
  const hasAccess = accessRole !== "auditor" && (source.visibility === "public"
    || source.visibility === "unlisted"
    || roleMayWrite(accessRole));
  if (!hasAccess) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  try {
    if (!source.publisher_id) await getPublisherIdForAuthUser(source.user_id);
    const fork = await forkPlaybook(user.id, source.id);
    return c.json(fork, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fork playbook";
    return c.json({ error: message }, message === "Playbook not found" ? 404 : 500);
  }
});

// GET /api/manage/playbooks/:id - Get playbook details (User API key supported)
app.get("/manage/playbooks/:id", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:read");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const supabase = getServiceSupabase();

  const accessRole = await getPlaybookAccessRole(user.id, playbookId);
  if (!accessRole) return c.json({ error: "Playbook not found" }, 404);
  if (accessRole === "auditor") {
    const { data: playbook, error } = await supabase
      .from("playbooks")
      .select("id, guid, name, description, visibility, created_at, updated_at, user_id, tags")
      .eq("id", playbookId)
      .single();
    if (error || !playbook) return c.json({ error: "Playbook not found" }, 404);
    return c.json(playbookViewForRole({ ...playbook, current_user_role: "auditor" }, "auditor"));
  }

  const { data: playbook, error } = await supabase
    .from("playbooks")
    .select("*")
    .eq("id", playbookId)
    .single();

  if (error || !playbook) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  // Get related data. A skill's bundled files come with it: this is the
  // endpoint `apb pull` and `apb push` read, and a skill backed by a script is
  // only half a skill without them. The id travels too, so a push can update a
  // file in place instead of trying to create one that already exists.
  const [skills, mcpServers] = await Promise.all([
    supabase
      .from("skills")
      .select("*, skill_attachments(id, filename, content)")
      .eq("playbook_id", playbook.id),
    supabase.from("mcp_servers").select("*").eq("playbook_id", playbook.id),
  ]);

  const persona = playbookToPersona(playbook);

  type SkillAttachmentRow = { id: string; filename: string; content: string };
  type SkillWithAttachments = Record<string, unknown> & {
    skill_attachments?: SkillAttachmentRow[] | null;
  };
  const skillsWithFiles = ((skills.data ?? []) as unknown as SkillWithAttachments[]).map(
    ({ skill_attachments, ...skill }) => ({
      ...skill,
      // A stored name the serving rules would reject can never be written to
      // disk safely, so it is not handed to a client either.
      attachments: (skill_attachments ?? []).filter((file) => isSafeSkillFile(file.filename)),
    }),
  );

  return c.json({
    ...playbook,
    current_user_role: accessRole,
    persona,
    personas: [persona], // backward-compatible shape
    skills: skillsWithFiles,
    mcp_servers: mcpServers.data || [],
  });
});

// PUT /api/manage/playbooks/:id - Update playbook (User API key supported)
app.put("/manage/playbooks/:id", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));

  const accessRole = await getPlaybookAccessRole(user.id, playbookId);
  if (!roleMayWrite(accessRole)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c);

  const supabase = getServiceSupabase();

  const updateData = buildPlaybookUpdate(body, accessRole);

  // Older playbooks may predate publisher profiles. Do not let publishing one
  // preserve a missing publisher association; resolve profiles.id from auth.uid.
  if (updateData.visibility === "public" || updateData.visibility === "unlisted") {
    const { data: currentPlaybook, error: lookupError } = await supabase
      .from("playbooks")
      .select("user_id, publisher_id")
      .eq("id", playbookId)
      .maybeSingle();

    if (lookupError) {
      return c.json({ error: lookupError.message }, 500);
    }

    if (!currentPlaybook) {
      return c.json({ error: "Playbook not found" }, 404);
    }

    if (!currentPlaybook.publisher_id) {
      try {
        updateData.publisher_id = await getPublisherIdForAuthUser(currentPlaybook.user_id);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Publisher profile not found";
        return c.json({ error: message }, 500);
      }
    }
  }

  if (Object.keys(updateData).length === 0) {
    return c.json({ error: "No valid fields to update" }, 400);
  }

  const { data, error } = await supabase
    .from("playbooks")
    .update(updateData)
    .eq("id", playbookId)
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// DELETE /api/manage/playbooks/:id - Delete playbook (User API key supported)
app.delete("/manage/playbooks/:id", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));

  if (!(await checkPlaybookOwnership(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const supabase = getServiceSupabase();

  const { error } = await supabase
    .from("playbooks")
    .delete()
    .eq("id", playbookId);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// POST /api/manage/playbooks/:id/personas - Add persona (User API key supported)
app.post("/manage/playbooks/:id/personas", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "personas:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c);
  const { name, system_prompt, metadata } = body;

  if (!name || !system_prompt) {
    return c.json({ error: "Name and system_prompt are required" }, 400);
  }

  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("playbooks")
    .update({
      persona_name: name,
      persona_system_prompt: system_prompt,
      persona_metadata: metadata || {},
    })
    .eq("id", playbookId)
    .select("id, created_at, persona_name, persona_system_prompt, persona_metadata")
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(playbookToPersona(data), 201);
});

// PUT /api/manage/playbooks/:id/personas/:pid - Update persona (User API key supported)
app.put("/manage/playbooks/:id/personas/:pid", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "personas:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const personaId = c.req.param("pid");

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }
  if (personaId !== playbookId) {
    return c.json({ error: "Persona not found" }, 404);
  }

  const body = await readJson(c);
  const supabase = getServiceSupabase();

  const updateData: PlaybooksUpdate = {};
  if (body.name !== undefined) updateData.persona_name = body.name;
  if (body.system_prompt !== undefined) updateData.persona_system_prompt = body.system_prompt;
  if (body.metadata !== undefined) updateData.persona_metadata = body.metadata;

  const { data, error } = await supabase
    .from("playbooks")
    .update(updateData)
    .eq("id", playbookId)
    .select("id, created_at, persona_name, persona_system_prompt, persona_metadata")
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(playbookToPersona(data));
});

// DELETE /api/manage/playbooks/:id/personas/:pid - Delete persona (User API key supported)
app.delete("/manage/playbooks/:id/personas/:pid", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "personas:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const personaId = c.req.param("pid");

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }
  if (personaId !== playbookId) {
    return c.json({ error: "Persona not found" }, 404);
  }

  const supabase = getServiceSupabase();

  const { error } = await supabase
    .from("playbooks")
    .update({
      persona_name: "Assistant",
      persona_system_prompt: "You are a helpful AI assistant.",
      persona_metadata: {},
    })
    .eq("id", playbookId);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// POST /api/manage/playbooks/:id/skills - Add skill (User API key supported)
app.post("/manage/playbooks/:id/skills", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "skills:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c);
  const { name, description, content, licence } = body;

  const nameError = validateAgentSkillName(name);
  if (nameError) return c.json({ error: nameError }, 400);
  const descriptionError = validateAgentSkillDescription(description);
  if (descriptionError) return c.json({ error: descriptionError }, 400);
  const demonstrationError = demonstrationsError(content);
  if (demonstrationError) return c.json({ error: demonstrationError }, 400);
  const skillBundleError = bundleError(content);
  if (skillBundleError) return c.json({ error: skillBundleError }, 400);

  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("skills")
    .insert({
      playbook_id: playbookId,
      name,
      description: description || null,
      content: content || null,
      licence: licence || null,
    })
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data, 201);
});

// PUT /api/manage/playbooks/:id/skills/:sid - Update skill (User API key supported)
app.put("/manage/playbooks/:id/skills/:sid", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "skills:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const skillId = c.req.param("sid");

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c);
  const supabase = getServiceSupabase();

  if (body.name !== undefined) {
    const nameError = validateAgentSkillName(body.name);
    if (nameError) return c.json({ error: nameError }, 400);
  }
  if (body.description !== undefined) {
    const descriptionError = validateAgentSkillDescription(body.description);
    if (descriptionError) return c.json({ error: descriptionError }, 400);
  }
  if (body.content !== undefined) {
    const demonstrationError = demonstrationsError(body.content);
    if (demonstrationError) return c.json({ error: demonstrationError }, 400);
    const skillBundleError = bundleError(body.content);
    if (skillBundleError) return c.json({ error: skillBundleError }, 400);
  }

  // Whitelist allowed fields to prevent mass-assignment
  const updateData: SkillsUpdate = {};
  if (body.name !== undefined) updateData.name = body.name;
  if (body.description !== undefined) updateData.description = body.description;
  if (body.content !== undefined) updateData.content = body.content;
  if (body.licence !== undefined) updateData.licence = body.licence;

  if (Object.keys(updateData).length === 0) {
    return c.json({ error: "No valid fields to update" }, 400);
  }

  const { data, error } = await supabase
    .from("skills")
    .update(updateData)
    .eq("id", skillId)
    .eq("playbook_id", playbookId)
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// DELETE /api/manage/playbooks/:id/skills/:sid - Delete skill (User API key supported)
app.delete("/manage/playbooks/:id/skills/:sid", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "skills:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const skillId = c.req.param("sid");

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const supabase = getServiceSupabase();

  const { error } = await supabase
    .from("skills")
    .delete()
    .eq("id", skillId)
    .eq("playbook_id", playbookId);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// MCP servers management (User API key supported)
const MCP_TRANSPORT_TYPES = new Set(["stdio", "http", "sse", "openapi"]);

// GET /api/manage/playbooks/:id/mcp-servers - List MCP servers for a playbook
app.get("/manage/playbooks/:id/mcp-servers", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from("mcp_servers")
    .select("*")
    .eq("playbook_id", playbookId)
    .order("created_at", { ascending: true });

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data || []);
});

// POST /api/manage/playbooks/:id/mcp-servers - Add MCP server to playbook
app.post("/manage/playbooks/:id/mcp-servers", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c).catch(() => ({}));
  const { name, description, tools, resources, transport_type, transport_config } = body;
  const supabase = getServiceSupabase();

  if (!name) {
    return c.json({ error: "Name is required" }, 400);
  }
  if (transport_type !== undefined && !MCP_TRANSPORT_TYPES.has(transport_type)) {
    return c.json({ error: "Invalid MCP transport type" }, 400);
  }
  if (transport_config !== undefined && (typeof transport_config !== "object" || transport_config === null || Array.isArray(transport_config))) {
    return c.json({ error: "Transport configuration must be an object" }, 400);
  }
  if (configReferencesSecrets(transport_config) && !(await userMayRouteSecrets(c.req.raw, user.id, playbookId))) {
    return c.json({ error: SECRET_ROUTING_DENIED }, 403);
  }

  const insertData = {
    playbook_id: playbookId,
    name,
    description: description || null,
    tools: tools || [],
    resources: resources || [],
    transport_type: transport_type || "http",
    transport_config: transport_config || {},
  };

  const { data, error } = await supabase
    .from("mcp_servers")
    .insert(insertData)
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data, 201);
});

// PUT /api/manage/playbooks/:id/mcp-servers/:mid - Update MCP server
app.put("/manage/playbooks/:id/mcp-servers/:mid", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const mcpId = c.req.param("mid");
  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c).catch(() => ({}));
  const supabase = getServiceSupabase();

  if (body.transport_type !== undefined && !MCP_TRANSPORT_TYPES.has(body.transport_type)) {
    return c.json({ error: "Invalid MCP transport type" }, 400);
  }
  if (body.transport_config !== undefined && (typeof body.transport_config !== "object" || body.transport_config === null || Array.isArray(body.transport_config))) {
    return c.json({ error: "Transport configuration must be an object" }, 400);
  }
  if (configReferencesSecrets(body.transport_config) && !(await userMayRouteSecrets(c.req.raw, user.id, playbookId))) {
    return c.json({ error: SECRET_ROUTING_DENIED }, 403);
  }

  // Whitelist allowed fields to prevent mass-assignment
  const updateData: MCPServersUpdate = {};
  if (body.name !== undefined) updateData.name = body.name;
  if (body.description !== undefined) updateData.description = body.description;
  if (body.tools !== undefined) updateData.tools = body.tools;
  if (body.resources !== undefined) updateData.resources = body.resources;
  if (body.transport_type !== undefined) updateData.transport_type = body.transport_type;
  if (body.transport_config !== undefined) updateData.transport_config = body.transport_config;

  if (Object.keys(updateData).length === 0) {
    return c.json({ error: "No valid fields to update" }, 400);
  }

  const { data, error } = await supabase
    .from("mcp_servers")
    .update(updateData)
    .eq("id", mcpId)
    .eq("playbook_id", playbookId)
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// DELETE /api/manage/playbooks/:id/mcp-servers/:mid - Delete MCP server
app.delete("/manage/playbooks/:id/mcp-servers/:mid", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "playbooks:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const mcpId = c.req.param("mid");
  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const supabase = getServiceSupabase();
  const { error } = await supabase
    .from("mcp_servers")
    .delete()
    .eq("id", mcpId)
    .eq("playbook_id", playbookId);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// ============================================
// SKILL ATTACHMENTS API
// ============================================

// Who may read a skill's attachments. Public and unlisted skills need no
// credential. A private one needs owner or editor access, shown by a browser
// session or by a user API key with skills:read, the read half of the
// skills:write that uploading an attachment already accepts. Only a session
// used to count here, so a key that could read these files inline through
// GET /manage/playbooks/:id got 403 on the file's own path.
//
// A key of the playbook itself with skills:read (or admin) is accepted too: it
// already reads the same files through the MCP endpoint and through
// GET /api/playbooks/:guid. An auditor key never gets skill content.
async function mayReadSkillAttachments(c: AppContext, skill: SkillWithPlaybookAccess): Promise<boolean> {
  const visibility = skill.playbooks?.visibility;
  if (visibility === "public" || visibility === "unlisted") return true;
  const user = await getUserFromAuthOrApiKey(c, "skills:read");
  if (user) return checkPlaybookWriteAccess(user.id, skill.playbook_id);
  const playbookKey = await validateApiKey(c.req.raw, "skills:read");
  return playbookKey?.playbooks.id === skill.playbook_id;
}

// GET /api/manage/skills/:skillId/attachments - List attachments for a skill
app.get("/manage/skills/:skillId/attachments", async (c) => {
  const skillId = c.req.param("skillId");
  const supabase = getServiceSupabase();

  // First check if skill exists and is accessible
  const { data: skillData, error: skillError } = await supabase
    .from("skills")
    .select("id, playbook_id, playbooks!inner(visibility, user_id)")
    .eq("id", skillId)
    .single();

  const skill = skillData as SkillWithPlaybookAccess | null;

  if (skillError || !skill) {
    return c.json({ error: "Skill not found" }, 404);
  }

  if (!(await mayReadSkillAttachments(c, skill))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const { data: attachmentData, error: attachmentError } = await supabase
    .from("skill_attachments")
    .select("id, filename, file_type, language, description, content, size_bytes, created_at, updated_at")
    .eq("skill_id", skillId)
    .order("created_at", { ascending: true });

  if (attachmentError) {
    return c.json({ error: attachmentError.message }, 500);
  }

  return c.json(attachmentData || []);
});

// GET /api/manage/skills/:skillId/attachments/:attachmentId - Get attachment content
app.get("/manage/skills/:skillId/attachments/:attachmentId", async (c) => {
  const skillId = c.req.param("skillId");
  const attachmentId = c.req.param("attachmentId");
  const supabase = getServiceSupabase();

  // Check skill access
  const { data: skillData } = await supabase
    .from("skills")
    .select("id, playbook_id, playbooks!inner(visibility, user_id)")
    .eq("id", skillId)
    .single();

  const skill = skillData as SkillWithPlaybookAccess | null;

  if (!skill) {
    return c.json({ error: "Skill not found" }, 404);
  }

  if (!(await mayReadSkillAttachments(c, skill))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const { data, error } = await supabase
    .from("skill_attachments")
    .select("*")
    .eq("id", attachmentId)
    .eq("skill_id", skillId)
    .single();

  if (error || !data) {
    return c.json({ error: "Attachment not found" }, 404);
  }

  // Option to get raw content
  const raw = c.req.query("raw") === "true";
  if (raw) {
    return new Response(data.content, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `inline; filename="${data.filename}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return c.json(data);
});

// POST /api/manage/skills/:skillId/attachments - Upload attachment
app.post("/manage/skills/:skillId/attachments", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "skills:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const skillId = c.req.param("skillId");
  const supabase = getServiceSupabase();

  // Check skill ownership
  const { data: skillData } = await supabase
    .from("skills")
    .select("id, playbook_id, playbooks!inner(user_id)")
    .eq("id", skillId)
    .single();

  const skill = skillData as SkillWithPlaybookOwner | null;

  if (!skill) {
    return c.json({ error: "Skill not found" }, 404);
  }

  if (!(await checkPlaybookWriteAccess(user.id, skill.playbook_id))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  // Check attachment count limit
  const { count } = await supabase
    .from("skill_attachments")
    .select("id", { count: "exact", head: true })
    .eq("skill_id", skillId);

  if ((count || 0) >= ATTACHMENT_LIMITS.MAX_FILES_PER_SKILL) {
    return c.json({
      error: `Maximum ${ATTACHMENT_LIMITS.MAX_FILES_PER_SKILL} attachments per skill`
    }, 400);
  }

  const body = await readJson(c);
  const { filename, content, file_type, language, description } = body;

  if (!filename || !content) {
    return c.json({ error: "filename and content are required" }, 400);
  }

  // Validate attachment
  const validation = validateAttachment(filename, content, file_type);
  if (!validation.valid) {
    return c.json({ error: validation.errors.join(", ") }, 400);
  }

  // Calculate size
  const sizeBytes = new TextEncoder().encode(content).length;

  const { data, error } = await supabase
    .from("skill_attachments")
    .insert({
      skill_id: skillId,
      filename: validation.sanitizedFilename || filename,
      file_type: validation.detectedType || file_type,
      language: language || null,
      description: description || null,
      content,
      size_bytes: sizeBytes,
    })
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data, 201);
});

// PUT /api/manage/skills/:skillId/attachments/:attachmentId - Update attachment
app.put("/manage/skills/:skillId/attachments/:attachmentId", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "skills:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const skillId = c.req.param("skillId");
  const attachmentId = c.req.param("attachmentId");
  const supabase = getServiceSupabase();

  // Check skill ownership
  const { data: skillData } = await supabase
    .from("skills")
    .select("id, playbook_id, playbooks!inner(user_id)")
    .eq("id", skillId)
    .single();

  const skill = skillData as SkillWithPlaybookOwner | null;

  if (!skill || !(await checkPlaybookWriteAccess(user.id, skill.playbook_id))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await readJson(c);
  const updates: SkillAttachmentsUpdate = {};

  // Validate filename if provided
  if (body.filename) {
    const filenameValidation = validateFilename(body.filename);
    if (!filenameValidation.valid) {
      return c.json({ error: filenameValidation.errors.join(", ") }, 400);
    }
    updates.filename = filenameValidation.sanitizedFilename;
  }

  // Validate content if provided
  if (body.content) {
    const contentValidation = validateContent(body.content);
    if (!contentValidation.valid) {
      return c.json({ error: contentValidation.errors.join(", ") }, 400);
    }
    updates.content = body.content;
    updates.size_bytes = new TextEncoder().encode(body.content).length;
  }

  // Optional fields
  if (body.file_type && ALLOWED_FILE_TYPES.includes(body.file_type)) {
    updates.file_type = body.file_type;
  }
  if (body.language !== undefined) updates.language = body.language;
  if (body.description !== undefined) updates.description = body.description;

  const { data, error } = await supabase
    .from("skill_attachments")
    .update(updates)
    .eq("id", attachmentId)
    .eq("skill_id", skillId)
    .select()
    .single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// DELETE /api/manage/skills/:skillId/attachments/:attachmentId - Delete attachment
app.delete("/manage/skills/:skillId/attachments/:attachmentId", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "skills:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const skillId = c.req.param("skillId");
  const attachmentId = c.req.param("attachmentId");
  const supabase = getServiceSupabase();

  // Check skill ownership
  const { data } = await supabase
    .from("skills")
    .select("id, playbook_id, playbooks!inner(user_id)")
    .eq("id", skillId)
    .single();

  const skill = data as SkillWithPlaybookOwner | null;

  if (!skill || !(await checkPlaybookWriteAccess(user.id, skill.playbook_id))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const { error } = await supabase
    .from("skill_attachments")
    .delete()
    .eq("id", attachmentId)
    .eq("skill_id", skillId);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// ============================================
// MEMORY MANAGEMENT (via Management API)
// ============================================

// GET /api/manage/playbooks/:id/memory - List/search memories
app.get("/manage/playbooks/:id/memory", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "memory:read");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Playbook not found" }, 404);
  }
  let options;
  try { options = parseMemorySearch(c.req.query()); }
  catch (error) { return c.json({ error: (error as Error).message }, 400); }
  try { return c.json(await searchMemories(playbookId, options)); }
  catch (error) { return c.json({ error: (error as Error).message }, 500); }
});

// DELETE /api/manage/playbooks/:id/memory - Reset all memories, including archive and history
app.delete("/manage/playbooks/:id/memory", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "memory:write");
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  // History is removed atomically by the memory_id ON DELETE CASCADE constraint.
  const { error } = await getServiceSupabase()
    .from("memories")
    .delete()
    .eq("playbook_id", playbookId);
  if (error) return c.json({ error: error.message }, 500);
  return c.json({ success: true });
});

// GET /api/manage/playbooks/:id/memory/:key - Get specific memory
app.get("/manage/playbooks/:id/memory/:key", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "memory:read");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const key = c.req.param("key");
  const supabase = getServiceSupabase();

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  const { data, error } = await supabase
        .from("memories")
        .select("*")
    .eq("playbook_id", playbookId)
    .eq("key", key)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return c.json({ error: "Memory not found" }, 404);
    }
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// PUT /api/manage/playbooks/:id/memory/:key - Write memory
app.put("/manage/playbooks/:id/memory/:key", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "memory:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const key = c.req.param("key");
  const supabase = getServiceSupabase();

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  const body = await readJson(c);
  const {
    value,
    tags,
    description,
    tier,
    parent_key,
    priority,
    access_count,
    last_accessed_at,
    summary,
    source_task_id,
    retention_policy,
    memory_type,
    status,
    metadata,
  } = body;
  let memoryFields;
  try { memoryFields = memoryWriteFields(body); }
  catch (error) { return c.json({ error: (error as Error).message }, 400); }

  if (
    value === undefined &&
    tags === undefined &&
    description === undefined &&
    tier === undefined &&
    parent_key === undefined &&
    priority === undefined &&
    access_count === undefined &&
    last_accessed_at === undefined &&
    summary === undefined &&
    source_task_id === undefined &&
    retention_policy === undefined &&
    memory_type === undefined &&
    status === undefined &&
    metadata === undefined &&
    body.memory_at === undefined &&
    body.is_archived === undefined
  ) {
    return c.json({ error: "No memory fields provided" }, 400);
  }

  if (tags !== undefined && !Array.isArray(tags)) {
    return c.json({ error: "Tags must be an array of strings" }, 400);
  }

  const upsertData: Record<string, unknown> = {
    playbook_id: playbookId,
    value,
    updated_at: new Date().toISOString(),
    key,
    ...memoryFields,
  };

  if (value === undefined) {
    delete upsertData.value;
  }

  if (tags !== undefined) {
    upsertData.tags = tags;
  }

  if (description !== undefined) {
    upsertData.description = description;
  }
  if (tier !== undefined) {
    upsertData.tier = tier;
  }
  if (parent_key !== undefined) {
    upsertData.parent_key = parent_key;
  }
  if (priority !== undefined) {
    upsertData.priority = priority;
  }
  if (access_count !== undefined) {
    upsertData.access_count = access_count;
  }
  if (last_accessed_at !== undefined) {
    upsertData.last_accessed_at = last_accessed_at;
  }
  if (summary !== undefined) {
    upsertData.summary = summary;
  }
  if (source_task_id !== undefined) {
    upsertData.source_task_id = source_task_id;
  }
  if (retention_policy !== undefined) {
    upsertData.retention_policy = retention_policy;
  }
  if (memory_type !== undefined) {
    upsertData.memory_type = memory_type;
  }
  if (status !== undefined) {
    upsertData.status = status;
  }
  if (metadata !== undefined) {
    // The same check as the other memory writes: a malformed recording is
    // refused here rather than skipped by every reader downstream.
    const invalidRecording = recordingError(metadata);
    if (invalidRecording) return c.json({ error: invalidRecording }, 400);
    upsertData.metadata = metadata;
  }

  const mutation = value === undefined
    ? supabase.from("memories").update(upsertData as MemoriesUpdate).eq("playbook_id", playbookId).eq("key", key)
    : supabase.from("memories").upsert(upsertData, { onConflict: "playbook_id,key" });
  const { data, error } = await mutation.select("*").single();

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json(data);
});

// DELETE /api/manage/playbooks/:id/memory/:key - Delete memory
app.delete("/manage/playbooks/:id/memory/:key", async (c) => {
  const user = await getUserFromAuthOrApiKey(c, "memory:write");
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const key = c.req.param("key");
  const supabase = getServiceSupabase();

  if (!(await checkPlaybookWriteAccess(user.id, playbookId))) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  const { error } = await supabase
    .from("memories")
    .delete()
    .eq("playbook_id", playbookId)
    .eq("key", key);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  return c.json({ success: true });
});

// ============================================
// OPENAPI SPEC FOR MANAGEMENT API
// ============================================

// GET /api/manage/openapi.json - OpenAPI spec for management API
app.get("/manage/openapi.json", (c) => {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://agentplaybooks.ai";

  return c.json({
    openapi: "3.1.0",
    info: {
      title: "AgentPlaybooks Management API",
      description: "API for AI agents to create and manage playbooks. Use with User API Key for authentication.",
      version: API_VERSION,
    },
    servers: [{ url: `${baseUrl}/api` }],
    security: [{ bearerAuth: [] }],
    paths: {
      "/manage/playbooks": {
        get: {
          operationId: "listPlaybooks",
          summary: "List all playbooks owned by the authenticated user",
          responses: {
            "200": {
              description: "List of playbooks",
              content: {
                "application/json": {
                  schema: { type: "array", items: { $ref: "#/components/schemas/Playbook" } }
                }
              }
            }
          }
        },
        post: {
          operationId: "createPlaybook",
          summary: "Create a new playbook",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name", "description"],
                  properties: {
                    name: { type: "string", description: "Playbook name" },
                    description: { type: "string", description: "Playbook description" },
                    visibility: { type: "string", enum: ["public", "private", "unlisted"], description: "Visibility of the playbook" }
                  }
                }
              }
            }
          },
          responses: { "201": { description: "Playbook created" } }
        }
      },
      "/manage/playbooks/{id}": {
        get: {
          operationId: "getPlaybook",
          summary: "Get playbook details including personas, skills, and MCP servers",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "200": { description: "Playbook details" } }
        },
        put: {
          operationId: "updatePlaybook",
          summary: "Update playbook",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    description: { type: "string" },
                    visibility: { type: "string", enum: ["public", "private", "unlisted"], description: "Visibility of the playbook" }
                  }
                }
              }
            }
          },
          responses: { "200": { description: "Playbook updated" } }
        },
        delete: {
          operationId: "deletePlaybook",
          summary: "Delete playbook",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "200": { description: "Playbook deleted" } }
        }
      },
      "/manage/playbooks/{id}/personas": {
        post: {
          operationId: "createPersona",
          summary: "Add a persona to a playbook",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name", "system_prompt"],
                  properties: {
                    name: { type: "string", description: "Persona name" },
                    system_prompt: { type: "string", description: "System prompt for the AI" },
                    metadata: { type: "object", description: "Optional metadata" }
                  }
                }
              }
            }
          },
          responses: { "201": { description: "Persona created" } }
        }
      },
      "/manage/playbooks/{id}/personas/{pid}": {
        put: {
          operationId: "updatePersona",
          summary: "Update a persona",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "pid", in: "path", required: true, schema: { type: "string", format: "uuid" } }
          ],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    system_prompt: { type: "string" },
                    metadata: { type: "object" }
                  }
                }
              }
            }
          },
          responses: { "200": { description: "Persona updated" } }
        },
        delete: {
          operationId: "deletePersona",
          summary: "Delete a persona",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "pid", in: "path", required: true, schema: { type: "string", format: "uuid" } }
          ],
          responses: { "200": { description: "Persona deleted" } }
        }
      },
      "/manage/playbooks/{id}/skills": {
        post: {
          operationId: "createSkill",
          summary: "Add a skill to a playbook",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name"],
                  properties: {
                    name: { type: "string", description: "Agent Skills-compatible name (lowercase kebab-case)" },
                    description: { type: "string", description: "What the skill does" },
                    definition: {
                      type: "object",
                      description: "Skill definition with parameters schema",
                      properties: {
                        parameters: {
                          type: "object",
                          properties: {
                            type: { type: "string", enum: ["object"] },
                            properties: { type: "object" },
                            required: { type: "array", items: { type: "string" } }
                          }
                        }
                      }
                    },
                    examples: { type: "array", description: "Example usages" }
                  }
                }
              }
            }
          },
          responses: { "201": { description: "Skill created" } }
        }
      },
      "/manage/playbooks/{id}/skills/{sid}": {
        put: {
          operationId: "updateSkill",
          summary: "Update a skill",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "sid", in: "path", required: true, schema: { type: "string", format: "uuid" } }
          ],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    description: { type: "string" },
                    definition: { type: "object" },
                    examples: { type: "array" }
                  }
                }
              }
            }
          },
          responses: { "200": { description: "Skill updated" } }
        },
        delete: {
          operationId: "deleteSkill",
          summary: "Delete a skill",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "sid", in: "path", required: true, schema: { type: "string", format: "uuid" } }
          ],
          responses: { "200": { description: "Skill deleted" } }
        }
      },
      // Memory endpoints for management
      "/manage/playbooks/{id}/memory": {
        delete: {
          operationId: "resetMemories",
          summary: "Permanently reset all memories in a playbook",
          description: "Deletes every memory, including archived memories and previous versions. Ignores search filters and pagination. Requires memory:write and owner or editor access.",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "All memories and their history deleted" },
            "401": { description: "Authentication or memory:write permission required" },
            "404": { description: "Playbook not found or write access denied" },
          },
        },
        get: {
          operationId: "listMemories",
          summary: "List or search memories in a playbook",
          description: "Search current memories by default. scope=archived includes archived entries and previous versions; history_key selects the history of one current key. Supports text, tags, memory time and pagination.",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" }, description: "Playbook ID" },
            ...MEMORY_SEARCH_PARAMETERS,
          ],
          responses: {
            "200": {
              description: "List of memories",
              content: {
                "application/json": {
                  schema: { type: "array", items: { $ref: "#/components/schemas/Memory" } }
                }
              }
            }
          }
        }
      },
      "/manage/playbooks/{id}/memory/{key}": {
        get: {
          operationId: "getMemory",
          summary: "Get a specific memory by key",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "key", in: "path", required: true, schema: { type: "string" } }
          ],
          responses: { "200": { description: "Memory entry" } }
        },
        put: {
          operationId: "writeMemory",
          summary: "Create or update a memory entry",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "key", in: "path", required: true, schema: { type: "string" } }
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  minProperties: 1,
                  properties: {
                    value: { description: "Any JSON value to store; required when creating a new entry" },
                    memory_at: { type: "string", format: "date-time", description: "Optional memory time with timezone; defaults to save time when value is supplied" },
                    is_archived: { type: "boolean", description: "Hide from normal search; false restores visibility. Can be updated without resending value." },
                    tags: { type: "array", items: { type: "string" }, description: "Tags for categorization" },
                    description: { type: "string", description: "Human-readable description" }
                  }
                }
              }
            }
          },
          responses: { "200": { description: "Memory written" } }
        },
        delete: {
          operationId: "deleteMemory",
          summary: "Delete a memory entry",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "key", in: "path", required: true, schema: { type: "string" } }
          ],
          responses: { "200": { description: "Memory deleted" } }
        }
      },
      ...operationPathsFromTools(
        [...ACCOUNT_TOOLS, ...projectPlaybookToolsForUser()],
        (tool) => `/control/${tool.name}`,
      ),
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "User API Key starting with apb_live_"
        }
      },
      schemas: {
        Playbook: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            guid: { type: "string", description: "Public identifier for the playbook" },
            name: { type: "string" },
            description: { type: "string" },
            visibility: { type: "string" },
            persona_count: { type: "integer" },
            skill_count: { type: "integer" },
            mcp_server_count: { type: "integer" },
            created_at: { type: "string", format: "date-time" },
            updated_at: { type: "string", format: "date-time" }
          }
        },
        Memory: {
          type: "object",
          description: "A memory entry storing persistent data with optional tags and description",
          properties: {
            key: { type: "string", description: "Unique key identifier" },
            value: { description: "Stored JSON value" },
            memory_at: { type: "string", format: "date-time" },
            is_archived: { type: "boolean" },
            memory_id: { type: "string", format: "uuid", description: "Original entry ID in search results" },
            history_id: { type: "string", nullable: true, description: "Revision ID in search results; null for current entries" },
            tags: { type: "array", items: { type: "string" }, description: "Tags for categorization and search" },
            description: { type: "string", description: "Human-readable description of this memory" },
            updated_at: { type: "string", format: "date-time" }
          }
        },
        Skill: {
          type: "object",
          description: "A skill defines a capability or rule for solving tasks",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string", description: "Agent Skills-compatible name (lowercase kebab-case)" },
            description: { type: "string", description: "What this skill does" },
            definition: { type: "object", description: "Skill definition with parameters schema" },
            examples: { type: "array", description: "Example usages" },
            priority: { type: "integer", description: "Priority (higher = more important)" }
          }
        },
        Persona: {
          type: "object",
          description: "An AI personality with a system prompt",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string" },
            system_prompt: { type: "string" },
            metadata: { type: "object" }
          }
        }
      }
    }
  });
});

// ============================================
// PUBLIC PLAYBOOKS ENDPOINTS
// ============================================

// GET /api/public/playbooks - List public playbooks with star counts
app.get("/public/playbooks", async (c) => {
  const search = c.req.query("search");
  const sort = c.req.query("sort") || "stars"; // stars, newest, name
  const limit = parseInt(c.req.query("limit") || "50");
  const supabase = getServiceSupabase();

  // Get playbooks with their publishers directly
  let query = supabase
    .from("playbooks")
    .select(`
      id, guid, name, description, config, visibility, star_count, tags, created_at, updated_at, user_id,
      persona_name,
      skills:skills(count),
      mcp_servers:mcp_servers(count),
      publisher:profiles(id, display_name, avatar_svg, website_url, is_verified, is_virtual)
    `)
    .eq("visibility", "public");

  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  switch (sort) {
    case "newest":
      query = query.order("created_at", { ascending: false });
      break;
    case "name":
      query = query.order("name", { ascending: true });
      break;
    case "stars":
    default:
      query = query.order("star_count", { ascending: false, nullsFirst: false });
      break;
  }

  const { data, error } = await query.limit(limit);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  type PlaybookWithJoins = PlaybookWithCounts & { publisher?: ProfileSummary | null };
  const playbookRows = (data as unknown as PlaybookWithJoins[] | null) ?? [];

  // Transform count objects to numbers with consistent naming
  const playbooks = playbookRows.map((p) => {
    const profile = p.publisher;
    return {
      ...p,
      personas_count: p.persona_name ? 1 : 0,
      skills_count: p.skills?.[0]?.count || 0,
      mcp_servers_count: p.mcp_servers?.[0]?.count || 0,
      tags: p.tags || [],
      // Publisher info from profile
      publisher: profile ? {
        id: profile.id,
        name: profile.display_name,
        avatar_svg: profile.avatar_svg,
        website_url: profile.website_url,
        is_verified: profile.is_verified,
        is_virtual: profile.is_virtual,
      } : null,
      skills: undefined,
      mcp_servers: undefined,
    };
  });

  return c.json(playbooks);
});

// GET /api/playbooks/:id/star - Check if user starred the playbook
app.get("/playbooks/:id/star", async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ starred: false });
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const supabase = getServiceSupabase();

  const { data } = await supabase
    .from("playbook_stars")
    .select("id")
    .eq("playbook_id", playbookId)
    .eq("user_id", user.id)
    .single();

  return c.json({ starred: !!data });
});

// POST /api/playbooks/:id/star - Star or unstar a playbook
app.post("/playbooks/:id/star", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const playbookId = await resolvePlaybookId(c.req.param("id"));
  const supabase = getServiceSupabase();

  // Check if playbook exists and is public
  const { data: playbook } = await supabase
    .from("playbooks")
    .select("id, visibility")
    .eq("id", playbookId)
    .single();

  if (!playbook) {
    return c.json({ error: "Playbook not found" }, 404);
  }

  if (playbook.visibility !== 'public') {
    return c.json({ error: "Cannot star private playbooks" }, 403);
  }

  // Check if already starred
  const { data: existingStar } = await supabase
    .from("playbook_stars")
    .select("id")
    .eq("playbook_id", playbookId)
    .eq("user_id", user.id)
    .single();

  if (existingStar) {
    // Unstar
    const { error } = await supabase
      .from("playbook_stars")
      .delete()
      .eq("id", existingStar.id);

    if (error) {
      return c.json({ error: error.message }, 500);
    }

    return c.json({ starred: false, message: "Playbook unstarred" });
  } else {
    // Star
    const { error } = await supabase
      .from("playbook_stars")
      .insert({
        playbook_id: playbookId,
        user_id: user.id,
      });

    if (error) {
      return c.json({ error: error.message }, 500);
    }

    return c.json({ starred: true, message: "Playbook starred" });
  }
});

// GET /api/user/starred - Get user's starred playbooks
app.get("/user/starred", async (c) => {
  const user = await requireAuth(c);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from("playbook_stars")
    .select(`
      playbook_id,
      playbooks:playbook_id(
        id, guid, name, description, star_count, created_at, updated_at
      )
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  const starredRows = (data as unknown as StarredPlaybookRow[] | null) ?? [];
  const playbooks = starredRows
    .map((star) => star.playbooks)
    .filter((playbook): playbook is Playbook => Boolean(playbook));
  return c.json(playbooks);
});

// ============================================
// PUBLIC REPOSITORY ENDPOINTS (Skills & MCP from public playbooks)
// ============================================

// GET /api/public/skills - Get skills from all public playbooks (marketplace)
app.get("/public/skills", async (c) => {
  const search = c.req.query("search");
  const supabase = getServiceSupabase();

  // Get skills from public playbooks with their publishers
  let query = supabase
    .from("skills")
    .select(`
      *,
      skill_attachments(*),
      playbook:playbooks!inner(id, guid, name, visibility),
      publisher:profiles(id, display_name, avatar_svg, website_url, is_verified, is_virtual)
    `)
    .eq("playbook.visibility", "public")
    .order("created_at", { ascending: false });

  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  const { data, error } = await query.limit(50);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  type SkillWithJoins = SkillWithPlaybook & { publisher?: ProfileSummary | null };
  const skillsRows = (data as unknown as SkillWithJoins[] | null) ?? [];

  // Transform to include playbook and publisher info
  const skills = skillsRows.map((skill) => {
    const profile = skill.publisher;
    return {
      ...skill,
      playbook_guid: skill.playbook?.guid,
      playbook_name: skill.playbook?.name,
      publisher: profile ? {
        id: profile.id,
        name: profile.display_name,
        avatar_svg: profile.avatar_svg,
        website_url: profile.website_url,
        is_verified: profile.is_verified,
        is_virtual: profile.is_virtual,
      } : null,
      playbook: undefined // Remove nested object
    };
  });

  return c.json(skills);
});

// GET /api/public/skills/:id
app.get("/public/skills/:id", async (c) => {
  const id = c.req.param("id");
  const supabase = getSupabase();

  // This endpoint is unauthenticated, so the projection is explicit rather than
  // `*`: a column added to `skills` or `skill_attachments` later must be opted
  // into deliberately instead of being published the moment it is created.
  const { data, error } = await supabase
    .from("skills")
    .select(`
      id, playbook_id, publisher_id, name, description, content, licence, created_at, priority,
      skill_attachments(id, skill_id, filename, file_type, language, description, content, size_bytes, created_at),
      playbook:playbooks!inner(id, guid, name, visibility)
    `)
    .eq("id", id)
    .eq("playbook.visibility", "public")
    .single();

  if (error || !data) {
    return c.json({ error: "Skill not found" }, 404);
  }

  const skill = data as SkillWithPlaybook;
  return c.json({
    ...skill,
    playbook_guid: skill.playbook?.guid,
    playbook_name: skill.playbook?.name,
    playbook: undefined,
  });
});

// GET /api/public/mcp - Get MCP servers from all public playbooks (marketplace)
app.get("/public/mcp", async (c) => {
  const search = c.req.query("search");
  const supabase = getServiceSupabase();

  // Get MCP servers from public playbooks with their publishers
  let query = supabase
    .from("mcp_servers")
    .select(`
      *,
      playbook:playbooks!inner(id, guid, name, visibility),
      publisher:profiles(id, display_name, avatar_svg, website_url, is_verified, is_virtual)
    `)
    .eq("playbook.visibility", "public")
    .order("created_at", { ascending: false });

  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  const { data, error } = await query.limit(50);

  if (error) {
    return c.json({ error: error.message }, 500);
  }

  type MCPServerWithJoins = MCPServerWithPlaybook & { publisher?: ProfileSummary | null };
  const serverRows = (data as unknown as MCPServerWithJoins[] | null) ?? [];

  // Transform to include playbook and publisher info
  const servers = serverRows.map((server) => {
    const profile = server.publisher;
    return {
      ...server,
      transport_config: publicTransportConfig(server.transport_config),
      playbook_guid: server.playbook?.guid,
      playbook_name: server.playbook?.name,
      publisher: profile ? {
        id: profile.id,
        name: profile.display_name,
        avatar_svg: profile.avatar_svg,
        website_url: profile.website_url,
        is_verified: profile.is_verified,
        is_virtual: profile.is_virtual,
      } : null,
      playbook: undefined
    };
  });

  return c.json(servers);
});

// GET /api/public/mcp/:id
app.get("/public/mcp/:id", async (c) => {
  const id = c.req.param("id");
  const supabase = getSupabase();

  // Explicit projection for the same reason as `/public/skills/:id`.
  // `transport_config` is deliberately included: the marketplace lets people
  // copy a shared MCP server into their own playbook.
  //
  // Its `auth` fields hold secret *names*, not values — `token_secret`,
  // `api_key_secret`, `client_secret`, `refresh_token_secret` are looked up in
  // the calling playbook's own vault at call time (see
  // `_shared/federation-secrets.ts` and `lib/mcp/secret-references.ts`). So a
  // shared server arrives as a template: it states which credential it needs,
  // and the copier supplies their own.
  //
  // `headers`, however, is free-form, and a URL can carry `?api_key=...`; both
  // can hold a literal token. publicTransportConfig withholds header values and
  // query strings in the response, keeping the names a copier needs.
  //
  // (This used to say credentials "live in `mcp_server_secrets`, which is
  // service-role only". That table was dropped — there is one vault now.)
  const { data, error } = await supabase
    .from("mcp_servers")
    .select(`
      id, playbook_id, publisher_id, name, description, tools, resources,
      transport_type, transport_config, created_at,
      playbook:playbooks!inner(id, guid, name, visibility)
    `)
    .eq("id", id)
    .eq("playbook.visibility", "public")
    .single();

  if (error || !data) {
    return c.json({ error: "MCP Server not found" }, 404);
  }

  const server = data as MCPServerWithPlaybook;
  return c.json({
    ...server,
    transport_config: publicTransportConfig(server.transport_config),
    playbook_guid: server.playbook?.guid,
    playbook_name: server.playbook?.name,
    playbook: undefined,
  });
});

// ============================================
// FORMAT HELPERS
// ============================================

app.get("/health", (c) => {
  return c.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Export for Next.js
export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);
export const OPTIONS = handle(app);
