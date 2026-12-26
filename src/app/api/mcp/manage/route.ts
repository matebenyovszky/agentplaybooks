import { API_VERSION, apiCompatibilityInfo } from "@/lib/api-contract";
import { handle } from "@hono/vercel";
import { managementToolset } from "@/app/api/_shared/management-toolsets";
import { searchToolCatalog } from "@/app/api/_shared/toolsets";
import { startMcpToolUsage, succeedMcpToolUsage, skipMcpToolUsage, finishMcpToolUsage, noteMcpUsageActor } from "@/app/api/_shared/mcp-usage";
import { createApiApp, readJson } from "@/app/api/_shared/hono";
import { getServiceSupabase } from "@/app/api/_shared/supabase";
import type { UserApiKeysRow, Playbook, PlaybooksUpdate } from "@/lib/supabase/types";
import { getAuthenticatedUser, validateUserApiKey } from "@/app/api/_shared/auth";
import { grantsPermission } from "@/app/api/_shared/permissions";
import {
  isPlaybookTool,
  projectPlaybookToolsForUser,
} from "@/app/api/_shared/playbook-tools";
import { POST as handleScopedPlaybookMcpPost } from "@/app/api/mcp/[guid]/route";
import { createPlaybook, listAccessiblePlaybooks } from "@/lib/repositories/playbooks";
import { ACCOUNT_TOOLS } from "@/app/api/_shared/account-tools";
import { MCP_CATALOG_REVISION, McpDiagnosticError, mcpErrorData } from "@/app/api/_shared/mcp-diagnostics";
import { managementTools } from "@/app/api/_shared/management-tools";
import { structuredToolResult } from "@/app/api/_shared/mcp-tool-hints";
import { captureOperationResult } from "@/app/api/_shared/operation-result";
import {
  LATEST_PROTOCOL_VERSION,
  isNotification,
  mcpOriginRefusal,
  negotiateProtocolVersion,
  requestsEventStream,
} from "@/app/api/_shared/mcp-protocol";
import {
  INVALID_PARAMS,
  METHOD_NOT_FOUND,
  discoverResult,
  finishModernResponse,
  isModernRequest,
  markModernExchange,
  validateModernEnvelope,
} from "@/app/api/_shared/mcp-modern";
import {
  mrtrPrincipal,
  primitiveRequiredFields,
  resolveMrtrArgs,
} from "@/app/api/_shared/mcp-mrtr";
import {
  honorSubscriptionFilter,
  listenSseResponse,
  parseSubscriptionFilter,
  sha256Hex,
} from "@/app/api/_shared/mcp-subscriptions";
import { listenAllowed } from "@/app/api/_shared/mcp-listen-access";
import {
  checkPlaybookOwnership,
  checkPlaybookWriteAccess,
  getPlaybookAccessRole,
} from "@/app/api/_shared/guards";
import { playbookViewForRole } from "@/lib/audit-access";
import { listSkillSummaries } from "@/lib/repositories/skill-context";
import {
  oauthBearerChallenge,
  oauthResourceUrl,
} from "@/lib/mcp-oauth";

// MCP Server for Playbook Management
// Allows AI agents to create and manage playbooks through OAuth or a User API Key.

type PersonaSource = Pick<
  Playbook,
  "id" | "persona_name" | "persona_system_prompt" | "persona_metadata" | "created_at"
>;

// Check permission
type ManagementActor = Pick<UserApiKeysRow, "user_id" | "permissions"> & {
  kind: "oauth" | "user_key";
};

function hasPermission(actor: ManagementActor, permission: string): boolean {
  return grantsPermission(actor.permissions, permission);
}

async function authenticateManagementRequest(request: Request): Promise<ManagementActor | null> {
  const userKey = await validateUserApiKey(request);
  if (userKey) {
    return {
      kind: "user_key",
      user_id: userKey.user_id,
      permissions: userKey.permissions,
    };
  }

  const user = await getAuthenticatedUser(request);
  return user
    ? { kind: "oauth", user_id: user.id, permissions: ["full"] }
    : null;
}

function oauthChallengeHeaders() {
  return {
    "Cache-Control": "no-store",
    "WWW-Authenticate": oauthBearerChallenge(oauthResourceUrl()),
  };
}

// Helper: 1 Playbook = 1 Persona (persona stored on playbooks table)
function playbookToPersona(playbook: PersonaSource) {
  return {
    id: playbook.id,
    playbook_id: playbook.id,
    name: playbook.persona_name || "Assistant",
    system_prompt: playbook.persona_system_prompt || "You are a helpful AI assistant.",
    metadata: playbook.persona_metadata ?? {},
    created_at: playbook.created_at,
  };
}

const MCP_TOOLS = managementTools();
const finder = MCP_TOOLS.find(tool => tool.name === "find_tools")!;

const app = createApiApp("/api/mcp/manage");
app.use("*", async (c, next) => {
  const refusal = mcpOriginRefusal(c.req.raw);
  if (refusal) return refusal;
  await next();
  // Everything here is per account, so the modern envelope's cache scope stays
  // at its private default.
  c.res = await finishModernResponse(c.req.raw, c.res);
  // Hono copies the previous response's headers onto the new one, including a
  // length that no longer matches a rewritten body.
  c.res.headers.delete("Content-Length");
});
app.use("*", async (c, next) => {
  try { await next(); }
  finally { await finishMcpToolUsage(c.req.raw, c.res.status); }
});

const MANAGEMENT_SERVER_INFO = { name: "agentplaybooks-management", version: "0.4.0" };

function managementInstructions(viewName: string): string {
  return viewName === "directory"
    ? "Manage the authenticated user's playbooks, instructions, skills, memory, canvas and workflow runs using the individually listed tools. Playbook operations require playbook_id. Use update_persona to edit and reset_persona to reset. This directory profile does not expose connected-service dispatchers, secret handling or dynamic tool discovery. Account and playbook permissions apply to every operation."
    : "Manage the authenticated user's portable agents. The default core list is compact; use find_tools without playbook_id to discover more operations. Use find_tools(include_schemas=false) for short discovery and include_schemas=true for selected details or public /api/tools/{name}. For operations absent from the host catalog, use authenticated POST /api/control/{name} if HTTP execution is available. Full catalogs are an opt-in fallback; pinned domain views remain enforced. Playbook operations require playbook_id. Use update_persona to edit, reset_persona to reset. Use get_connection_info after a failure to inspect permissions and catalog visibility. Discovery does not register host functions. Use list_secrets for reveal policy and use_secret or use_secret_write for server-side credential injection. reveal_secret requires per-secret opt-in even for owner OAuth.";
}

// GET /api/mcp/manage - Return MCP server manifest
app.get("/", async (c) => {
  if (requestsEventStream(c.req.header("Accept"))) {
    return c.body(null, 405, { Allow: "POST" });
  }
  const actor = await authenticateManagementRequest(c.req.raw);

  // Do not serialize the full 50-tool manifest for unauthenticated probes.
  // Misconfigured MCP clients retry this endpoint in bursts, so keep the 401
  // small while including the protected-resource challenge OAuth clients need.
  if (!actor) {
    return c.json({
      error: "Authentication required. Connect with OAuth or provide a User API Key in Authorization or X-API-Key.",
    }, 401, oauthChallengeHeaders());
  }

  const view = managementToolset(MCP_TOOLS, c.req.query("toolset") ?? c.req.header("X-AgentPlaybooks-Toolset"));
  if ("error" in view) return c.json({ error: view.error }, 400);
  const manifest = {
    protocolVersion: LATEST_PROTOCOL_VERSION,
    _meta: { "ai.agentplaybooks/catalogRevision": MCP_CATALOG_REVISION, "ai.agentplaybooks/apiVersion": API_VERSION },
    serverInfo: {
      name: "agentplaybooks-management",
      title: "AgentPlaybooks Management",
      version: "0.4.0",
      description: "Vendor-neutral control plane for portable agents: manage playbooks, skills, memory, canvas, connected MCP/OpenAPI tools, workflows, and encrypted secrets.",
    },
    capabilities: {
      tools: {},
    },
    tools: view.advertised,
    _auth: {
      required: true,
      type: "oauth2",
      description: "Interactive OAuth 2.1 with PKCE; User API Keys remain supported for automation and CI.",
      authenticated: true,
      actor: actor.kind,
    },
  };

  return c.json(manifest);
});

// POST /api/mcp/manage - Handle MCP JSON-RPC requests
app.post("/", async (c) => {
  const actor = await authenticateManagementRequest(c.req.raw);

  // Reject before parsing an attacker-controlled body. Authentication failures
  // use a null JSON-RPC id because the request body has deliberately not been
  // decoded; the HTTP 401 is the authoritative transport signal.
  if (!actor) {
    return c.json({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32001,
        message: "Authentication required. Connect with OAuth or provide a User API Key in Authorization or X-API-Key.",
      },
    }, 401, oauthChallengeHeaders());
  }

  let body;
  try {
    body = await readJson(c);
  } catch {
    return c.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON" } }, 400);
  }
  if (!body || Array.isArray(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return c.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC request" } }, 400);
  }
  const { method, params, id } = body;
  // Cancellation/progress notifications from newer clients must not receive a
  // JSON-RPC error response, or execute a tool accidentally without a call id.
  if (isNotification(method, id)) return c.body(null, 202);
  // Dual-era, like the playbook endpoint: modern per-request metadata selects
  // the 2026-07-28 envelope, `initialize` the handshake. Authentication stays
  // first on both — this endpoint is an OAuth protected resource, so a 401 on
  // discovery is the correct way to start the flow here.
  const modern = isModernRequest(method, params);
  if (modern) {
    const problem = validateModernEnvelope(c.req.raw, body);
    if (problem) {
      return c.json({
        jsonrpc: "2.0",
        id,
        error: { code: problem.code, message: problem.message, ...(problem.data ? { data: problem.data } : {}) },
      }, problem.status);
    }
    if (method === "initialize") {
      return c.json({ jsonrpc: "2.0", id, error: { code: METHOD_NOT_FOUND, message: "Method not found: initialize" } }, 404);
    }
    markModernExchange(c.req.raw, method);
  }
  const view = managementToolset(MCP_TOOLS, c.req.query("toolset") ?? c.req.header("X-AgentPlaybooks-Toolset"));
  if ("error" in view) return c.json({ jsonrpc: "2.0", id, error: { code: -32602, message: view.error } }, 400);
  if (method === "tools/call") {
    startMcpToolUsage(c.req.raw, MCP_TOOLS.some(tool => tool.name === params?.name) ? params.name : "connected_tool", "management");
    noteMcpUsageActor(c.req.raw, { kind: "account", id: actor.user_id, accountId: actor.user_id });
  }
  // A legacy request's `MCP-Protocol-Version` header is not validated. Rejecting
  // an unknown version with `400 {"error": ...}` once stranded dual-era
  // clients: too error-shaped to ignore, too unlike UnsupportedProtocolVersionError
  // (no -32022, no `data.supported`) to retry against. Modern requests get
  // exactly that error from validateModernEnvelope above.

  // Handle MCP methods
  switch (method) {
    case "server/discover":
      return c.json({
        jsonrpc: "2.0",
        id,
        result: discoverResult(MANAGEMENT_SERVER_INFO, {
          capabilities: { tools: await listenAllowed({ anonymous: false, accountId: actor.user_id }) ? { listChanged: true } : {} },
          instructions: managementInstructions(view.name),
        }),
      });

    case "initialize":
      const requestedVersion = params?.protocolVersion as string | undefined;
      return c.json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: negotiateProtocolVersion(requestedVersion),
          _meta: { "ai.agentplaybooks/catalogRevision": MCP_CATALOG_REVISION, "ai.agentplaybooks/apiVersion": API_VERSION },
          serverInfo: { ...MANAGEMENT_SERVER_INFO, title: "AgentPlaybooks Management" },
          capabilities: { tools: {} },
          instructions: managementInstructions(view.name),
        },
      });

    case "notifications/initialized":
      return c.body(null, 202);

    case "ping":
      // Removed in 2026-07-28; handshake-era clients still use it for liveness.
      return modern
        ? c.json({ jsonrpc: "2.0", id, error: { code: METHOD_NOT_FOUND, message: "Method not found: ping" } }, 404)
        : c.json({ jsonrpc: "2.0", id, result: {} });

    case "tools/list":
      return c.body(
        `{"jsonrpc":"2.0","id":${JSON.stringify(id) ?? "null"},"result":{"tools":${JSON.stringify(view.advertised)}}}`,
        200,
        { "Content-Type": "application/json; charset=UTF-8" },
      );

    case "tools/call": {
      const toolName = params?.name as string;
      let args = params?.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
        ? { ...params.arguments as Record<string, unknown> }
        : {};

      try {
        const federated = typeof toolName === "string" && toolName.includes("__")
          && ["core", "full", "runtime"].includes(view.name);
        if (!view.allows(toolName) && !federated) {
          return c.json({ jsonrpc: "2.0", id, error: { code: -32602, message: `Tool is unknown or unavailable in toolset "${view.name}".`, data: mcpErrorData(new McpDiagnosticError("Unavailable tool", MCP_TOOLS.some(tool => tool.name === toolName) ? "toolset_excluded" : "unknown_tool", ["Inspect get_connection_info or tools/list for this connection. Refresh the host catalog if a supported tool is missing; pinned toolsets deliberately exclude other domains."])) } });
        }
        const catalogTool = MCP_TOOLS.find((tool) => tool.name === toolName);
        if (catalogTool) {
          const resolved = await resolveMrtrArgs({
            modern,
            method: "tools/call",
            name: toolName,
            args,
            required: primitiveRequiredFields(catalogTool.inputSchema),
            params,
            principal: await mrtrPrincipal(c.req.raw, actor.user_id),
          });
          if (resolved.kind === "error") {
            return c.json({ jsonrpc: "2.0", id, error: { code: resolved.code, message: resolved.message } }, 400);
          }
          if (resolved.kind === "input_required") {
            return c.json({ jsonrpc: "2.0", id, result: resolved.result });
          }
          args = resolved.args;
        }
        if (toolName === "get_connection_info") {
          succeedMcpToolUsage(c.req.raw);
          const info = {
            catalog_revision: MCP_CATALOG_REVISION,
            api: apiCompatibilityInfo(),
            toolset: view.name,
            credential_kind: actor.kind,
            account_permissions: actor.permissions,
            advertised_tools: view.advertised.map(tool => tool.name),
            callable_tools: view.searchable.map(tool => tool.name),
            public_tool_catalog: "/api/tools",
            rest_operation_template: "/api/control/{name}",
            versioned_rest_operation_template: "/api/v1/control/{name}",
            host_registration: "unknown_to_server",
            secret_reveal: { supported: view.allows("reveal_secret"), requires: ["playbook secrets:read access", "per-secret allow_api_key_reveal=true", "unexpired secret", "successful audit write", "user need for raw access"] },
            next_steps: [
              "If a local function is missing, the request never reached this server. If the tool is callable but not advertised, update the server catalog first. Then refresh the host tool catalog and start a new conversation if needed. find_tools returns schemas; it cannot register host functions.",
              "Load selected schemas with find_tools(include_schemas=true), or public /api/tools/{name}. For unregistered host tools, use authenticated POST /api/control/{name} when an HTTP executor is available. Full catalogs are an opt-in fallback for hosts without either path.",
              "Account permissions are not playbook authorization. Use get_secret_status for a named secret, or list_secrets, to inspect value-free capabilities. Proxy header injection needs no reveal; browser form login is a separate client capability.",
            ],
          };
          return c.json({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(info) }], structuredContent: info } });
        }
        if (toolName === "find_tools" && (!args.playbook_id || !["core", "full", "runtime"].includes(view.name))) {
          if (typeof args.query !== "string" || !args.query.trim()) throw new Error("query is required");
          const matches = searchToolCatalog(view.searchable, args.query, typeof args.limit === "number" ? args.limit : 10, { includeSchemas: args.include_schemas !== false });
          const result = structuredToolResult([finder], toolName, matches);
          succeedMcpToolUsage(c.req.raw);
          return c.json({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(result ?? matches) }], ...(result ? { structuredContent: result } : {}) } });
        }
        if (isPlaybookTool(toolName) || federated) {
          const playbookId = typeof args.playbook_id === "string" ? args.playbook_id : "";
          if (!playbookId) {
            return c.json({
              jsonrpc: "2.0",
              id,
              error: { code: -32602, message: "playbook_id is required", data: mcpErrorData(new McpDiagnosticError("Missing playbook", "missing_playbook_id", ["Pass the selected playbook UUID or GUID as playbook_id."])) },
            });
          }

          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(playbookId);
          let playbookQuery = getServiceSupabase().from("playbooks").select("id, guid");
          playbookQuery = isUuid
            ? playbookQuery.eq("id", playbookId)
            : playbookQuery.eq("guid", playbookId);
          const { data: target } = await playbookQuery.maybeSingle();
          if (!target) {
            return c.json({
              jsonrpc: "2.0",
              id,
              error: { code: -32001, message: "Playbook not found" },
            });
          }

          const scopedArguments = { ...args };
          delete scopedArguments.playbook_id;
          // Internal merge needs schemas; only the final result follows the requested verbosity.
          if (toolName === "find_tools") scopedArguments.include_schemas = true;
          const scopedUrl = new URL(c.req.raw.url);
          scopedUrl.pathname = `/api/mcp/${encodeURIComponent(target.guid)}`;
          // The account view was already enforced. Its canvas/secrets/core names
          // are not playbook-endpoint policies; never forward them accidentally.
          scopedUrl.searchParams.delete("toolset");
          if (view.name === "runtime") scopedUrl.searchParams.set("toolset", "runtime");
          const scopedRequest = new Request(scopedUrl, {
            method: "POST",
            headers: new Headers(c.req.raw.headers),
            signal: c.req.raw.signal,
            body: JSON.stringify({
              jsonrpc: "2.0",
              id,
              method: "tools/call",
              params: {
                name: toolName,
                arguments: scopedArguments,
                ...(params?._meta ? { _meta: params._meta } : {}),
                ...(params?.inputResponses ? { inputResponses: params.inputResponses } : {}),
                ...(params?.requestState ? { requestState: params.requestState } : {}),
              },
            }),
          });

          skipMcpToolUsage(c.req.raw);
          const response = await handleScopedPlaybookMcpPost(scopedRequest);
          if (toolName !== "find_tools" || !response.ok) return response;
          const payload = await response.clone().json();
          if (!payload.result?.structuredContent?.matches) return response;
          const scopedMatches = projectPlaybookToolsForUser(payload.result.structuredContent.matches);
          const catalog = [...view.searchable, ...scopedMatches.filter(tool => !MCP_TOOLS.some(known => known.name === tool.name))];
          const matches = searchToolCatalog(catalog, String(args.query ?? ""), typeof args.limit === "number" ? args.limit : 10, { includeSchemas: args.include_schemas !== false });
          const result = structuredToolResult([finder], "find_tools", matches);
          return c.json({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result } });
        }

        const result = await executeManagementTool(toolName, args, actor);
        succeedMcpToolUsage(c.req.raw);
        // A declared outputSchema is honoured with matching structuredContent;
        // see mcp-tool-hints.ts for why the two must never drift apart.
        const structured = structuredToolResult(ACCOUNT_TOOLS, toolName, result);
        if (captureOperationResult(toolName, structured ?? result)) return c.body(null, 200);
        return c.json({
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(structured ?? result, null, 2) }],
            ...(structured ? { structuredContent: structured } : {}),
          },
        });
      } catch (error: unknown) {
        succeedMcpToolUsage(c.req.raw, true);
        const message =
          error instanceof Error
            ? error.message
            : typeof error === "string"
              ? error
              : "Tool execution failed";
        return c.json({
          jsonrpc: "2.0",
          id,
          error: {
            code: -32000,
            message,
            data: mcpErrorData(error),
          },
        });
      }
    }

    case "subscriptions/listen": {
      if (!modern) {
        return c.json({
          jsonrpc: "2.0",
          id,
          error: { code: METHOD_NOT_FOUND, message: "Method not found: subscriptions/listen" },
        }, 200);
      }
      if (!await listenAllowed({ anonymous: false, accountId: actor.user_id })) {
        // Not offered to this account: the client re-lists instead.
        return c.json({
          jsonrpc: "2.0",
          id,
          error: { code: METHOD_NOT_FOUND, message: "Method not found: subscriptions/listen" },
        }, 404);
      }
      const parsed = parseSubscriptionFilter(params);
      if ("error" in parsed) {
        return c.json({ jsonrpc: "2.0", id, error: { code: INVALID_PARAMS, message: parsed.error } }, 400);
      }
      const honored = honorSubscriptionFilter(parsed.filter, { toolsListChanged: true });
      const advertised = view.advertised.map((tool) => tool.name).join("\n");
      return listenSseResponse({
        id: typeof id === "string" || typeof id === "number" ? id : 0,
        honored,
        signal: c.req.raw.signal,
        snapshot: async () => (honored.toolsListChanged ? { toolsList: await sha256Hex(advertised) } : {}),
      });
    }

    default:
      // 404 tells a modern client "this endpoint exists, that method does not";
      // legacy callers keep their 200.
      return c.json({
        jsonrpc: "2.0",
        id,
        error: { code: METHOD_NOT_FOUND, message: `Method not found: ${method}` },
      }, modern ? 404 : 200);
  }
});

export const GET = handle(app);
export const POST = handle(app);
export const OPTIONS = handle(app);

// Execute management tools
async function executeManagementTool(
  toolName: string,
  args: Record<string, unknown>,
  actor: ManagementActor
): Promise<unknown> {
  const supabase = getServiceSupabase();
  const userId = actor.user_id;

  switch (toolName) {
    case "get_profile": {
      // Never accept a model-supplied account selector. The immutable auth user
      // ID identifies the same profile for API keys, OAuth, and reconnections.
      if (Object.keys(args).length) throw new Error("get_profile accepts no arguments");
      if (!userId?.trim()) throw new Error("Authenticated profile unavailable");
      const { data, error } = await supabase.from("profiles")
        .select("display_name").eq("auth_user_id", userId).maybeSingle();
      if (error) throw new Error("Profile metadata unavailable");
      return { id: userId, ...(typeof data?.display_name === "string" && data.display_name.trim() ? { name: data.display_name } : {}) };
    }

    case "list_playbooks": {
      if (!hasPermission(actor, "playbooks:read")) {
        throw new Error("Permission denied: playbooks:read required");
      }

      const query = args.query;
      const limit = args.limit ?? 50;
      const offset = args.offset ?? 0;
      if (query !== undefined && (typeof query !== "string" || query.length > 200)) {
        throw new Error("query must be a string of at most 200 characters");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100
        || typeof offset !== "number" || !Number.isInteger(offset) || offset < 0 || offset > 999) {
        throw new Error("limit must be 1-100 and offset must be 0-999");
      }
      const playbooks = await listAccessiblePlaybooks(userId, { compact: true, query, limit, offset });
      return playbooks.map((playbook) => ({
        ...playbook,
        persona_count: playbook.persona_name ? 1 : 0,
      }));
    }

    case "create_playbook": {
      if (!hasPermission(actor, "playbooks:write")) {
        throw new Error("Permission denied: playbooks:write required");
      }

      const { name, description, visibility, tags, persona_name, persona_system_prompt, persona_metadata, instructions } = args as {
        name: string;
        description?: string;
        visibility?: 'public' | 'private' | 'unlisted';
        tags?: string[];
        persona_name?: string;
        persona_system_prompt?: string;
        persona_metadata?: Record<string, unknown>;
        instructions?: string;
      };

      if (!name) throw new Error("name is required");

      return createPlaybook(userId, {
        name,
        description: description || null,
        visibility: visibility || "private",
        tags: tags || [],
        persona_name: persona_name || null,
        persona_system_prompt: persona_system_prompt || null,
        persona_metadata: persona_metadata || {},
        instructions: instructions || null,
      });
    }

    case "get_playbook": {
      if (!hasPermission(actor, "playbooks:read")) {
        throw new Error("Permission denied: playbooks:read required");
      }

      const { playbook_id } = args as { playbook_id: string };
      if (!playbook_id) throw new Error("playbook_id is required");

      const accessRole = await getPlaybookAccessRole(userId, playbook_id);
      if (!accessRole) throw new Error("Playbook not found");
      if (accessRole === "auditor") {
        const { data: playbook, error } = await supabase
          .from("playbooks")
          .select("id, guid, name, description, visibility, created_at, updated_at, user_id, tags")
          .eq("id", playbook_id)
          .single();
        if (error || !playbook) throw new Error("Playbook not found");
        return playbookViewForRole({ ...playbook, current_user_role: "auditor" }, "auditor");
      }

      const { data: playbook, error } = await supabase
        .from("playbooks")
        .select("*")
        .eq("id", playbook_id)
        .single();

      if (error || !playbook) throw new Error("Playbook not found");

      const includeContent = args.include_content === true;
      const memoryLimit = args.memory_limit ?? 20;
      const memoryOffset = args.memory_offset ?? 0;
      if (typeof memoryLimit !== "number" || !Number.isInteger(memoryLimit) || memoryLimit < 1 || memoryLimit > 100
        || typeof memoryOffset !== "number" || !Number.isInteger(memoryOffset) || memoryOffset < 0 || memoryOffset > 10000) {
        throw new Error("memory_limit must be 1-100 and memory_offset must be 0-10000");
      }
      let memoryQuery = supabase.from("memories")
        .select(includeContent ? "*" : "key, summary, tier, priority, tags, memory_at, updated_at")
        .eq("playbook_id", playbook.id).eq("is_archived", false);
      if (!includeContent) memoryQuery = memoryQuery.order("priority", { ascending: false })
        .order("key", { ascending: true }).range(memoryOffset, memoryOffset + memoryLimit);
      const [skills, mcpServers, memories] = await Promise.all([
        includeContent
          ? supabase.from("skills").select("*").eq("playbook_id", playbook.id).then(({ data, error }) => {
            if (error) throw error;
            return data || [];
          })
          : listSkillSummaries(supabase, playbook.id),
        supabase.from("mcp_servers").select(includeContent ? "*" : "id, name, description, transport_type, created_at").eq("playbook_id", playbook.id),
        memoryQuery,
      ]);
      if (mcpServers.error) throw mcpServers.error;
      if (memories.error) throw memories.error;

      return {
        ...playbook,
        current_user_role: accessRole,
        // 1 playbook = 1 persona
        persona: playbookToPersona(playbook),
        personas: [playbookToPersona(playbook)], // backward-compatible shape
        skills,
        mcp_servers: mcpServers.data || [],
        memories: includeContent ? memories.data || [] : (memories.data || []).slice(0, memoryLimit),
        ...(!includeContent ? { memory_page: {
          offset: memoryOffset, limit: memoryLimit,
          has_more: (memories.data?.length || 0) > memoryLimit,
          next_offset: (memories.data?.length || 0) > memoryLimit ? memoryOffset + memoryLimit : null,
        } } : {}),
      };
    }

    case "delete_playbook": {
      if (!hasPermission(actor, "playbooks:write")) {
        throw new Error("Permission denied: playbooks:write required");
      }

      const { playbook_id } = args as { playbook_id: string };
      if (!playbook_id) throw new Error("playbook_id is required");
      if (!await checkPlaybookOwnership(userId, playbook_id)) {
        throw new Error("Only the playbook owner can delete it");
      }

      const { error } = await supabase
        .from("playbooks")
        .delete()
        .eq("id", playbook_id);

      if (error) throw new Error(error.message);
      return { success: true, message: "Playbook deleted" };
    }

    case "create_persona": {
      if (!hasPermission(actor, "personas:write")) {
        throw new Error("Permission denied: personas:write required");
      }

      const { playbook_id, name, system_prompt, metadata } = args as {
        playbook_id: string;
        name: string;
        system_prompt: string;
        metadata?: Record<string, unknown>;
      };

      if (!playbook_id) throw new Error("playbook_id is required");
      if (!name) throw new Error("name is required");
      if (!system_prompt) throw new Error("system_prompt is required");

      if (!await checkPlaybookWriteAccess(userId, playbook_id)) throw new Error("Playbook not found");

      const { data, error } = await supabase
        .from("playbooks")
        .update({
          persona_name: name,
          persona_system_prompt: system_prompt,
          persona_metadata: metadata || {},
        })
        .eq("id", playbook_id)
        .select("*")
        .single();

      if (error || !data) throw new Error(error?.message || "Failed to set persona");
      return playbookToPersona(data);
    }

    case "update_persona": {
      if (!hasPermission(actor, "personas:write")) {
        throw new Error("Permission denied: personas:write required");
      }

      const { playbook_id, persona_id, ...updates } = args as {
        playbook_id: string;
        persona_id: string;
        name?: string;
        system_prompt?: string;
        metadata?: Record<string, unknown>;
      };

      if (!playbook_id) throw new Error("playbook_id is required");
      // Old callers may still send persona_id; reject a conflicting identity.
      if (persona_id !== undefined && persona_id !== playbook_id) {
        throw new Error("Invalid persona_id (persona is a singleton and uses playbook_id)");
      }

      if (!await checkPlaybookWriteAccess(userId, playbook_id)) throw new Error("Playbook not found");

      const updateData: PlaybooksUpdate = {};
      if (updates.name !== undefined) updateData.persona_name = updates.name;
      if (updates.system_prompt !== undefined) updateData.persona_system_prompt = updates.system_prompt;
      if (updates.metadata !== undefined) updateData.persona_metadata = updates.metadata;

      const { data, error } = await supabase
        .from("playbooks")
        .update(updateData)
        .eq("id", playbook_id)
        .select("*")
        .single();

      if (error || !data) throw new Error(error?.message || "Failed to update persona");
      return playbookToPersona(data);
    }

    case "reset_persona":
    case "delete_persona": {
      if (!hasPermission(actor, "personas:write")) {
        throw new Error("Permission denied: personas:write required");
      }

      const { playbook_id, persona_id } = args as {
        playbook_id: string;
        persona_id: string;
      };

      if (!playbook_id || (toolName === "delete_persona" && !persona_id)) {
        throw new Error("playbook_id and (for legacy delete_persona) persona_id are required");
      }
      if (persona_id !== undefined && persona_id !== playbook_id) {
        throw new Error("Invalid persona_id (persona is a singleton and uses playbook_id)");
      }

      if (!await checkPlaybookWriteAccess(userId, playbook_id)) throw new Error("Playbook not found");

      const { error } = await supabase
        .from("playbooks")
        .update({
          persona_name: "Assistant",
          persona_system_prompt: "You are a helpful AI assistant.",
          persona_metadata: {},
        })
        .eq("id", playbook_id);

      if (error) throw new Error(error.message);
      return { success: true };
    }

    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}
