import { readModernMeta } from "./mcp-modern";

/**
 * Multi Round-Trip Requests (MCP 2026-07-28 / SEP-2322).
 *
 * The server never holds in-flight elicitation state. Anything the retry
 * needs is either in `inputResponses` or in an HMAC-protected `requestState`
 * the client echoes. That is what lets this run on a stateless Worker: the
 * isolate that answers the retry does not have to be the one that asked.
 *
 * `requestState` is attacker-controlled on the way back. Integrity is HMAC
 * over a payload that binds principal, method, name, a digest of the
 * original arguments, and an expiry. The HMAC key is HKDF of
 * `SECRETS_ENCRYPTION_KEY` (already required for the secrets vault). When
 * that key is missing we still emit `inputRequests` and refuse any inbound
 * `requestState`, which the spec allows: at least one of the two fields
 * must be present.
 */

const META_PREFIX = "io.modelcontextprotocol/";
const HKDF_SALT = "agentplaybooks-mcp-mrtr";
const HKDF_INFO = "mcp-request-state-v1";
const STATE_TTL_MS = 10 * 60 * 1000;
const STATE_VERSION = "v1";

export type ElicitField = {
  name: string;
  schema: Record<string, unknown>;
  description?: string;
};

export type InputRequiredResult = {
  resultType: "input_required";
  inputRequests: Record<string, {
    method: "elicitation/create";
    params: {
      mode: "form";
      message: string;
      requestedSchema: {
        type: "object";
        properties: Record<string, Record<string, unknown>>;
        required: string[];
      };
    };
  }>;
  requestState?: string;
};

export type MrtrResolution =
  | { kind: "args"; args: Record<string, unknown> }
  | { kind: "input_required"; result: InputRequiredResult }
  | { kind: "error"; code: number; message: string };

type RequestStatePayload = {
  v: 1;
  exp: number;
  principal: string;
  method: string;
  name: string;
  fields: string[];
  digest: string;
};

const PRIMITIVE_TYPES = new Set(["string", "number", "integer", "boolean"]);

export function clientSupportsFormElicitation(params: unknown): boolean {
  const capabilities = readModernMeta(params)?.clientCapabilities;
  if (!capabilities || typeof capabilities !== "object" || Array.isArray(capabilities)) return false;
  const elicitation = (capabilities as { elicitation?: unknown }).elicitation;
  if (elicitation == null) return false;
  if (typeof elicitation !== "object" || Array.isArray(elicitation)) return false;
  const modes = elicitation as { form?: unknown; url?: unknown };
  // An empty object is form-only (the spec's implicit form example). URL-only
  // clients set `url` and omit `form`.
  if (modes.form === undefined && modes.url !== undefined) return false;
  return true;
}

export function isInputRequiredResult(value: unknown): value is InputRequiredResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return (value as { resultType?: unknown }).resultType === "input_required";
}

/**
 * Primitive required fields from a tool `inputSchema`. Nested objects and
 * arrays cannot go in an elicitation form, so they stay on the existing
 * error path.
 */
export function primitiveRequiredFields(schema: Record<string, unknown> | undefined): ElicitField[] {
  if (!schema || schema.type !== "object") return [];
  const properties = schema.properties && typeof schema.properties === "object" && !Array.isArray(schema.properties)
    ? schema.properties as Record<string, Record<string, unknown>>
    : {};
  const required = Array.isArray(schema.required)
    ? schema.required.filter((name): name is string => typeof name === "string")
    : [];
  const fields: ElicitField[] = [];
  for (const name of required) {
    const property = properties[name];
    if (!property || typeof property !== "object") continue;
    const type = property.type;
    if (typeof type !== "string" || !PRIMITIVE_TYPES.has(type)) continue;
    const fieldSchema: Record<string, unknown> = { type };
    if (typeof property.description === "string") fieldSchema.description = property.description;
    if (Array.isArray(property.enum)) fieldSchema.enum = property.enum;
    fields.push({
      name,
      schema: fieldSchema,
      description: typeof property.description === "string" ? property.description : undefined,
    });
  }
  return fields;
}

export function isBlankArg(value: unknown): boolean {
  return value === undefined || value === null || value === "";
}

export function readInputResponses(params: unknown): Record<string, unknown> | null {
  if (!params || typeof params !== "object" || Array.isArray(params)) return null;
  const responses = (params as { inputResponses?: unknown }).inputResponses;
  if (!responses || typeof responses !== "object" || Array.isArray(responses)) return null;
  return responses as Record<string, unknown>;
}

export function readRequestState(params: unknown): string | undefined {
  if (!params || typeof params !== "object" || Array.isArray(params)) return undefined;
  const state = (params as { requestState?: unknown }).requestState;
  return typeof state === "string" && state ? state : undefined;
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "==".slice((value.length * 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hmacKey(): Promise<CryptoKey | null> {
  const hex = process.env.SECRETS_ENCRYPTION_KEY;
  if (!hex || !/^[0-9a-f]{64}$/i.test(hex)) return null;
  const material = await crypto.subtle.importKey("raw", hexToBytes(hex) as BufferSource, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode(HKDF_SALT), info: new TextEncoder().encode(HKDF_INFO) },
    material,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    ["sign", "verify"],
  );
}

export async function argumentDigest(args: Record<string, unknown>, exclude: string[]): Promise<string> {
  const skip = new Set(exclude);
  const kept = Object.keys(args).filter((key) => !skip.has(key)).sort();
  const snapshot: Record<string, unknown> = {};
  for (const key of kept) snapshot[key] = args[key];
  return sha256Hex(JSON.stringify(snapshot));
}

export async function mintRequestState(payload: Omit<RequestStatePayload, "v">): Promise<string | undefined> {
  const key = await hmacKey();
  if (!key) return undefined;
  const body: RequestStatePayload = { v: 1, ...payload };
  const encoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(body)));
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(encoded)));
  return `${STATE_VERSION}.${encoded}.${bytesToBase64Url(mac)}`;
}

export async function verifyRequestState(
  token: string,
  expected: { principal: string; method: string; name: string; digest: string; now?: number },
): Promise<RequestStatePayload | null> {
  const key = await hmacKey();
  if (!key) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== STATE_VERSION) return null;
  const [, encoded, mac] = parts;
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    base64UrlToBytes(mac) as BufferSource,
    new TextEncoder().encode(encoded),
  );
  if (!valid) return null;
  let payload: RequestStatePayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(encoded))) as RequestStatePayload;
  } catch {
    return null;
  }
  if (payload.v !== 1 || typeof payload.exp !== "number") return null;
  if ((expected.now ?? Date.now()) > payload.exp) return null;
  if (payload.principal !== expected.principal) return null;
  if (payload.method !== expected.method || payload.name !== expected.name) return null;
  if (payload.digest !== expected.digest) return null;
  if (!Array.isArray(payload.fields)) return null;
  return payload;
}

function elicitationMessage(fields: ElicitField[], fallback: string): string {
  if (fields.length === 1) {
    return fields[0].description
      ? `Please provide ${fields[0].name}: ${fields[0].description}`
      : `Please provide ${fields[0].name}.`;
  }
  return fallback;
}

function mergeAcceptedContent(
  args: Record<string, unknown>,
  responses: Record<string, unknown>,
  allowed: Set<string>,
): { args: Record<string, unknown>; declined?: string } {
  const merged = { ...args };
  for (const value of Object.values(responses)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const result = value as { action?: unknown; content?: unknown };
    if (result.action === "decline") return { args: merged, declined: "Elicitation declined" };
    if (result.action === "cancel") return { args: merged, declined: "Elicitation cancelled" };
    if (result.action !== "accept") continue;
    const content = result.content;
    if (!content || typeof content !== "object" || Array.isArray(content)) continue;
    for (const [field, fieldValue] of Object.entries(content as Record<string, unknown>)) {
      if (!allowed.has(field)) continue;
      merged[field] = fieldValue;
    }
  }
  return { args: merged };
}

export async function resolveMrtrArgs(options: {
  modern: boolean;
  method: "tools/call" | "resources/read" | "prompts/get";
  name: string;
  args: Record<string, unknown>;
  required: ElicitField[];
  params: unknown;
  principal: string;
  message?: string;
  now?: number;
}): Promise<MrtrResolution> {
  const { modern, method, name, required, params, principal } = options;
  let args = { ...options.args };
  const allowed = new Set(required.map((field) => field.name));
  const inboundState = readRequestState(params);
  const responses = readInputResponses(params);

  if (inboundState) {
    const digest = await argumentDigest(args, Array.from(allowed));
    const verified = await verifyRequestState(inboundState, { principal, method, name, digest, now: options.now });
    if (!verified) {
      return { kind: "error", code: -32602, message: "Invalid requestState" };
    }
  }

  if (responses) {
    const merged = mergeAcceptedContent(args, responses, allowed);
    if (merged.declined) return { kind: "error", code: -32600, message: merged.declined };
    args = merged.args;
  }

  const missing = required.filter((field) => isBlankArg(args[field.name]));
  if (!missing.length) return { kind: "args", args };
  if (!modern || !clientSupportsFormElicitation(params)) return { kind: "args", args };

  const properties: Record<string, Record<string, unknown>> = {};
  for (const field of missing) properties[field.name] = field.schema;
  const digest = await argumentDigest(args, missing.map((field) => field.name));
  const requestState = await mintRequestState({
    exp: (options.now ?? Date.now()) + STATE_TTL_MS,
    principal,
    method,
    name,
    fields: missing.map((field) => field.name),
    digest,
  });

  const result: InputRequiredResult = {
    resultType: "input_required",
    inputRequests: {
      fields: {
        method: "elicitation/create",
        params: {
          mode: "form",
          message: elicitationMessage(missing, options.message ?? "Please provide the missing required fields."),
          requestedSchema: {
            type: "object",
            properties,
            required: missing.map((field) => field.name),
          },
        },
      },
    },
  };
  if (requestState) result.requestState = requestState;
  return { kind: "input_required", result };
}

/**
 * A stable principal id for requestState. Hashes a presented credential so
 * the token never carries the secret; anonymous public callers share `anon`.
 */
export async function mrtrPrincipal(request: Request, userId?: string | null): Promise<string> {
  if (userId) return `user:${userId}`;
  const presented = request.headers.get("Authorization") || request.headers.get("X-API-Key") || "";
  if (!presented) return "anon";
  return `cred:${(await sha256Hex(presented)).slice(0, 16)}`;
}

export { META_PREFIX };
