import { handle } from "@hono/vercel";
import { createApiApp } from "@/app/api/_shared/hono";
import { validateApiKey } from "@/app/api/_shared/auth";
import { getServiceSupabase, getSupabase } from "@/app/api/_shared/supabase";
import { anonymousMayCall, loadFederationSecrets } from "@/app/api/_shared/federation-secrets";
import { callFederatedTool, federatedCallPrefixes } from "@/lib/mcp/federation";
import { federationAuditWriter } from "@/app/api/_shared/audit";
import type { ApiKey, MCPServer } from "@/lib/supabase/types";
import { matchesPlaybook, playbookIdentifierColumn } from "@/lib/playbook-identifier";
import { isAnonymousPublicRequest, isPublicMcpServer } from "@/app/api/_shared/public-mcp-tools";

type AuthenticatedPlaybookKey = ApiKey & { playbooks: { id: string; guid: string } };

const app = createApiApp("/api/mcp/:guid/tools/:tool");

app.post("/", async (c) => {
  const guid = c.req.param("guid");
  const toolName = c.req.param("tool");
  if (!guid || !toolName) return c.json({ error: "Missing playbook GUID or tool name" }, 400);
  const supabase = getSupabase();
  let { data: playbook } = await supabase
    .from("playbooks")
    .select("id")
    .eq(playbookIdentifierColumn(guid), guid)
    .eq("visibility", "public")
    .single();
  const isPublicPlaybook = Boolean(playbook);
  let authenticatedKey: AuthenticatedPlaybookKey | null = null;
  if (!playbook) {
    authenticatedKey = await validateApiKey(c.req.raw, "tools:call");
    if (authenticatedKey && matchesPlaybook(authenticatedKey.playbooks, guid)) {
      playbook = { id: authenticatedKey.playbooks.id };
    }
  }
  if (!playbook) return c.json({ error: "Playbook not found" }, 404);
  const { data: rows } = await getServiceSupabase()
    .from("mcp_servers")
    .select("*")
    .eq("playbook_id", playbook.id);
  const server = ((rows || []) as MCPServer[]).find((item) =>
    federatedCallPrefixes(item).some((prefix) => toolName.startsWith(prefix)));
  if (!server) return c.json({ error: "Federated tool not found" }, 404);
  const anonymousPublic = await isAnonymousPublicRequest(c.req.raw, playbook.id, isPublicPlaybook);
  if (anonymousPublic && !isPublicMcpServer(server)) return c.json({ error: "tools:call permission required" }, 401);
  // "public" covers keyless upstreams only; see anonymousMayCall.
  if (!anonymousMayCall(server as MCPServer)) {
    const key = authenticatedKey || await validateApiKey(c.req.raw, "tools:call");
    if (!key || key.playbooks.id !== playbook.id) return c.json({ error: "tools:call permission required" }, 401);
  }
  const secrets = await loadFederationSecrets(server, playbook.id);
  const requestId = c.req.header("cf-ray") || c.req.header("x-request-id") || crypto.randomUUID();
  const audit = federationAuditWriter(playbook.id, requestId);
  try {
    const args = await c.req.json<Record<string, unknown>>().catch(() => ({}));
    const result = await callFederatedTool(server, toolName, args, { secrets, audit, readOnly: anonymousPublic });
    return c.json({ tool: toolName, result });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "Federated tool call failed", request_id: requestId }, 502);
  }
});

export const POST = handle(app);
