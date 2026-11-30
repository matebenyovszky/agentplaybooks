import { runMcpStdio } from "./mcp-stdio.js";
import { entraAccessToken, entraSession, entraStatus, loginWithEntra, logoutEntra } from "./entra.js";
import os from "node:os";
import { readFile } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";
import { printDoctor, publicReport, runDoctor, runGlobalDoctor } from "./doctor.js";
import { checkConnection, printConnection } from "./connection.js";
import {
  checkPrerequisites,
  chooseClientId,
  completeConsentViaServer,
  fetchConnectionState,
  fetchTemplate,
  planConsent,
} from "./auth-command.js";
import { applySync, planGlobalSync, planSync, printSyncPlan } from "./sync.js";
import { applyPluginPlan, planPluginExport, planPluginImport, printPluginPlan, publicPluginPlan } from "./agent-plugins.js";
import {
  applyHermesExport,
  hermesInstallHint,
  planHermesExport,
  printHermesExportPlan,
} from "./hermes-distribution.js";
import { applyConnect, planConnect, printConnectPlan } from "./connect.js";
import { applyHermesSetup, checkHermesTools, inspectHermes, planHermesSetup, printHermesSetup, publicHermesSetup } from "./hermes-setup.js";
import { applyHermesMemory, planHermesMemory, printHermesMemoryPlan } from "./hermes-memory.js";
import { applyHermesSync, planHermesSync, printHermesSyncPlan, publicSyncPlan } from "./hermes-bundle.js";
import {
  applyPull,
  applyPush,
  decidePush,
  listBackups,
  listPlaybooks,
  planGlobalPush,
  planPull,
  planPush,
  readLink,
  removeApiKey,
  resolveApiKey,
  resolveBaseUrl,
  saveApiKey,
  verifyApiKey,
} from "./remote.js";
import {
  applyRewrite,
  inventoryForAdoption,
  planAdoption,
  publicAdoption,
  readConfigForRewrite,
  rewriteConfig,
} from "./adopt.js";
import {
  assertSecretName,
  buildRunEnvironment,
  createOrRotateSecret,
  listVaultSecrets,
  readManifestSecrets,
  reconcileSecrets,
  resolvePlaybookKey,
  resolveSecretValue,
  runWithEnvironment,
  savePlaybookKey,
} from "./secrets.js";
import { promptForKey, promptForLine } from "./prompt.js";
import {
  auditQueryFromFlags,
  collectExportGuids,
  fetchAuditExport,
  fetchAuditPurge,
  fetchAuditVerify,
  requireUserKey,
  resolveAuditGuids,
  validateExportFormat,
} from "./audit.js";

const HELP = `AgentPlaybooks CLI

Usage:
  agentplaybooks connection check [--url=<base>] [--key-env=<VAR>] [--anonymous] [--json]
  agentplaybooks doctor [path] [--json] [--strict] [--global] [--include-vendored] [--target=ros2]
  agentplaybooks sync [path] [--apply] [--json] [--target=<types>] [--profile=<bot>]
  agentplaybooks sync --global [--apply] [--json] [--target=<types>] [--include-vendored]
  agentplaybooks plugin export [path] [--output=<directory>] [--apply] [--json]
  agentplaybooks plugin import <plugin-directory> [path] [--apply] [--json]
  agentplaybooks connect <guid>[,<guid>...] [path] [--apply] [--json] [--target=<types>]
                                [--name=<entry>] [--key-env=<VAR>] [--key-header=<H>]
                                [--profile=<bot>] [--hermes-home=<directory>]
  agentplaybooks connect --account [path] [--apply] [--json] [--target=<types>]
  agentplaybooks login [--url=<base>]
  agentplaybooks login --entra [--url=<base>] [--login-hint=<upn>]
  agentplaybooks token --entra [--url=<base>] [--json]
  agentplaybooks whoami --entra [--url=<base>] [--json]
  agentplaybooks memory setup <guid> --target=hermes [--hermes-home=<directory>]
                             [--profile=<bot>] [--shared=<guids>] [--team=<guids>] [--url=<base>] [--allow-insecure-http]
                             [--apply] [--json]
  agentplaybooks mcp stdio --url=<MCP endpoint> [--key-env=<variable>] [--entra]
  agentplaybooks hermes setup <guid> [path] [--profile=<bot>] [--hermes-home=<directory>]
                             [--tools-only] [--key-env=<VAR>] [--url=<base>] [--hermes-bin=<path>]
                             [--allow-insecure-http] [--apply] [--check] [--json]
  agentplaybooks hermes doctor <guid> [path] [--profile=<bot>] [--hermes-home=<directory>]
                             [--key-env=<VAR>] [--url=<base>] [--hermes-bin=<path>]
                             [--allow-insecure-http] [--check] [--json]
  agentplaybooks hermes sync <bundle-guid> [--url=<base>] [--memory=<guid>]
                             [--managed-dir=<directory>] [--hermes-home=<directory>]
                             [--hermes-bin=<path>] [--env-file=<file>] [--key-env=<VAR>]
                             [--allow-insecure-http] [--apply] [--json]
  agentplaybooks logout [--url=<base>] [--entra]
  agentplaybooks playbooks [--url=<base>] [--json]
  agentplaybooks backups <guid> [--url=<base>] [--json]
  agentplaybooks pull <id|guid> [path] [--snapshot=<id>] [--apply] [--json] [--url=<base>]
  agentplaybooks push [path] [--apply|--yes] [--json] [--url=<base>]
  agentplaybooks push --global [--apply|--yes] [--json] [--include-vendored]
  agentplaybooks export hermes <dir> [path] [--apply] [--json] [--name=<bot>]
                                     [--version=<v>]
  agentplaybooks auth <provider> [path] [--client-id=<id>] [--url=<base>]
      --client-id is only needed when the playbook's MCP server for that
      provider has no client_id configured.
  agentplaybooks secrets login <guid> [--url=<base>]
  agentplaybooks secrets status [path] [--json] [--url=<base>]
  agentplaybooks secrets push <NAME> [--from-env=<VAR>] [--yes] [--url=<base>]
  agentplaybooks secrets run [path] -- <command> [args...]
  agentplaybooks secrets adopt [path] [--global] [--apply] [--rewrite=<files>]
                              [--prefix=<P>] [--json] [--yes]
  agentplaybooks audit export [guid] [--format=jsonl|csv] [--since=ISO] [--until=ISO]
                              [--actor=<id>] [--action=<op>] [--playbook=<guid>] [--url=<base>]
  agentplaybooks audit verify [guid] [--playbook=<guid>] [--json] [--url=<base>]
  agentplaybooks audit purge <guid> [--days=N] [--yes] [--url=<base>]

Commands:
  connection On-demand OAuth/MCP self-check (discovery, initialize, tools, account).
  memory     Install and configure the native Hermes memory provider for a private
             playbook. Plan-only without --apply; credentials are never copied.
  hermes     'hermes setup' previews/restores complete skill trees and connects hosted
             MCP/OpenAPI tools in one selected profile. --tools-only skips restore.
             'hermes doctor' checks this host, profile permissions and credential
             presence; --check performs an MCP handshake and lists tools.
             'hermes sync' applies an organisation's bundle playbook to this
             machine's Hermes: config.hermes becomes Hermes's managed layer
             (point HERMES_MANAGED_DIR at --managed-dir), the bundle's skills a
             pinned skills directory, each bot playbook a profile installed or
             updated by Hermes, and --memory the personal memory of every one
             of those profiles (key from AGENTPLAYBOOKS_MEMORY_API_KEY, kept in
             the managed .env). --env-file adds credentials from a protected
             file; they are kept for later syncs. Bundle and bot playbooks are read anonymously,
             so they must be public or unlisted, unless --key-env names a variable
             holding a key that may read them (sent, never written). With that
             key, the secrets named in config.hermes.secrets are read from the
             bundle's vault into the managed .env. Plan-only without --apply.
  doctor     Audit agent instructions, skills, MCP configuration, secrets, and drift.
  sync       Plan or apply the canonical manifest and missing platform files
             for enabled targets (claude, cursor, codex, copilot, gemini,
             antigravity, hermes, grok), including portable custom agents.
             --target=claude,codex writes only those targets this run, not in
             addition to auto-detected ones, which is what a freshly pulled
             playbook needs.
             --global works across your home-scoped stores (~/.cursor/skills,
             ~/.claude/skills, the Hermes profile) instead of one project. It
             moves skills and custom agents only: a global MCP config holds credentials, so
             copying it between clients would spread them. Skills the clients
             ship with themselves are left out unless --include-vendored.
  plugin     Import or export an Agent Plugins 1.0 package. Core skills and MCP
             stay standard; ai.agentplaybooks adds secret references/bindings,
             never secret values. Plan-only unless --apply is supplied.
  export     Write the playbook this project is linked to as a Hermes Agent
             profile distribution: one playbook, one bot. The directory is
             what 'hermes profile install <dir> --name <bot>' expects, and
             'hermes profile update <bot>' takes later changes without
             touching the bot's sessions or memories.
             config.yaml is deliberately not shipped: 'profile install'
             replaces that file rather than merging it, so it would pin the
             bot's model. Use 'sync --target=hermes --profile <bot>' for the
             MCP servers and the bot's model instead.
  connect    Point an agent tool at one or more hosted playbooks, or use
             --account to manage every playbook the user key can access. The
             key is never written: the
             config carries \${VAR}, which the tool expands at launch — so set
             the variable before starting it, since a variable added afterwards
             is invisible to a running process and looks like a rejected key.
             The credential goes in X-API-Key by default; a client that reserves
             Authorization for itself would otherwise drop it silently.
  login      Store an AgentPlaybooks user API key (apb_...) for a remote.
             Reads AGENTPLAYBOOKS_API_KEY, or prompts on stdin.
  logout     Remove the stored API key for a remote.
  playbooks  List the playbooks the stored API key can access.
  backups    List immutable central backup revisions by playbook GUID, even
             after the playbook itself was deleted (owner only).
  pull       Restore the latest portable snapshot (or --snapshot=<id>) into
             .agents/ without overwriting conflicts. Legacy playbooks fall
             back to skill/MCP records.
  auth       Run the one-time OAuth consent for a user-scoped connection
             (Gmail, LinkedIn, X, ...) and store the resulting refresh token in
             the playbook vault. Federation renews it from then on. See which
             providers need it: curl <url>/api/connections
  push       Plan or apply uploading skills/MCP for hosted use plus a private,
             versioned portable backup with agents, skill resources, and manifest.
             Secret values are never sent.
             --global uploads this machine's own skills instead of one project's,
             as a workstation playbook. MCP configuration stays local: a
             home-scoped MCP config is where auth headers live.
  audit      Export (JSONL/CSV), verify the per-playbook hash chain, or purge
             rows older than --days. Uses the user API key; a playbook key that
             performs vault operations cannot read the trail.
  secrets    Work with the playbook's encrypted vault. 'status' compares what
             the playbook needs against the vault and this shell, 'push' stores
             one value, and 'run' injects values into one child process.
             'adopt' takes a credential that is already hard-coded in an MCP
             configuration, stores it in the vault, and — only for the files you
             name with --rewrite — replaces the literal with a \${VAR} reference.
             Without --rewrite no file is touched, so a configuration that works
             today keeps working.
             Requires a playbook-scoped API key: 'secrets login <guid>'.

Safety:
  doctor is read-only and local-only.
  sync and pull are plan-only unless --apply is explicitly supplied. push shows
  its plan and then asks; pass --yes (or --apply) to skip the question, which is
  what a script wants.
  Conflicting definitions are reported and skipped, never overwritten.
  Secret values are never written to disk, never printed, and never passed as
  command-line arguments. 'secrets push' reads the value from stdin or from a
  named environment variable and requires an explicit confirmation.
`;

function parse(args) {
  // `apb --help` reads as a command to a person, so it is treated as one here.
  // Without this the flag becomes an unknown command name and the user is told
  // off before being shown the help they asked for.
  const first = typeof args[0] === "string" ? args[0] : "";
  const command = first === "--help" || first === "-h" ? "help" : args[0];
  const flags = new Map();
  const positional = [];
  // Everything after a bare `--` belongs to the child command, not to us.
  const separator = args.indexOf("--");
  const own = separator === -1 ? args.slice(1) : args.slice(1, separator);
  const rest = separator === -1 ? [] : args.slice(separator + 1);
  const valueFlags = new Set(["--profile", "--hermes-home", "--target", "--name", "--key-env", "--key-header", "--url", "--shared", "--team", "--memory", "--managed-dir", "--hermes-bin", "--env-file", "--output", "--version", "--snapshot", "--client-id", "--playbook", "--from-env", "--rewrite", "--prefix", "--format", "--since", "--until", "--actor", "--action", "--operation", "--secret", "--limit", "--days", "--login-hint"]);
  for (let i = 0; i < own.length; i++) {
    const arg = own[i];
    if (arg.startsWith("--")) {
      const equals = arg.indexOf("=");
      if (equals === -1 && valueFlags.has(arg)) {
        if (!own[i + 1] || own[i + 1].startsWith("--")) throw new Error(`Missing value for ${arg}.`);
        flags.set(arg, own[++i]);
      } else if (equals === -1) flags.set(arg, true);
      else {
        if (valueFlags.has(arg.slice(0, equals)) && !arg.slice(equals + 1)) throw new Error(`Missing value for ${arg.slice(0, equals)}.`);
        flags.set(arg.slice(0, equals), arg.slice(equals + 1));
      }
    } else {
      positional.push(arg);
    }
  }
  return { command, flags, positional, rest };
}

async function confirm(question) {
  if (!process.stdin.isTTY) {
    throw new Error(`${question} Refusing to continue without an interactive confirmation; pass --yes if you mean it.`);
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await new Promise((resolve) => rl.question(`${question} Type 'yes' to continue: `, resolve));
    return answer.trim().toLowerCase() === "yes";
  } finally {
    rl.close();
  }
}

/**
 * Hand a URL to the desktop browser.
 *
 * Best effort by design: the authorize URL is also printed, so a machine with no
 * browser — a container, a remote shell — is not a dead end. The caller keeps
 * waiting on the loopback redirect either way, so the person can open the URL
 * wherever they like as long as it reaches this host.
 */
async function openBrowser(url) {
  const { spawn } = await import("node:child_process");
  const [command, args] = process.platform === "win32"
    // Not `cmd /c start`: cmd splits an unquoted URL at every `&`.
    ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
    : process.platform === "darwin"
      ? ["open", [url]]
      : ["xdg-open", [url]];
  try {
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    // Printed above; nothing else to do.
  }
}

async function requireApiKey(url) {
  const apiKey = await resolveApiKey(url);
  if (!apiKey) {
    throw new Error(`No API key for ${url}. Run 'agentplaybooks login' or set AGENTPLAYBOOKS_API_KEY.`);
  }
  return apiKey;
}

// File contents are useful on disk, not in a plan summary: they would bury
// the actual decisions in the JSON output.
function withoutContent(action) {
  const summary = { ...action };
  delete summary.content;
  return summary;
}

function printRemotePlan(kind, plan) {
  if (plan.actions.length === 0 && plan.conflicts.length === 0 && !(plan.warnings?.length > 0)) {
    console.log(`Nothing to ${kind}; already in sync.`);
  }
  for (const action of plan.actions) {
    console.log(`  ${action.action} ${action.kind} ${action.path ?? action.name}`);
    if (action.kind === "snapshot" && Array.isArray(action.paths)) {
      for (const file of action.paths.slice(0, 20)) console.log(`    ${file}`);
      if (action.paths.length > 20) console.log(`    … ${action.paths.length - 20} more file(s); use --json for the full path list.`);
    }
  }
  for (const item of plan.conflicts) {
    console.log(`  [conflict] ${item.kind} '${item.name}': ${item.reason}`);
  }
  for (const item of plan.warnings ?? []) {
    console.log(`  [warning] ${item.kind} '${item.name}': ${item.reason}`);
  }
}

/**
 * Which files on this machine the plan drew from, named explicitly. "push" and
 * "push --global" read different places, and the difference matters: one is a
 * project, the other is everything the developer has.
 */
function printPushScope(plan, root) {
  if (plan.scope === "global") {
    console.log(`Scope: user — every skill this machine has, found under ${root}.`);
    console.log("MCP configuration is not uploaded: a home-scoped MCP config is where auth headers live.");
    return;
  }
  console.log(`Scope: project — ${root}.`);
}

/**
 * Ask before uploading. The count goes in the question because that is the part
 * someone skims, and a pipe has nobody to answer, so it says what to pass.
 */
async function confirmPush(plan) {
  const target = plan.remote ? `playbook '${plan.remote.name}'` : "a new remote playbook";
  return confirm(`Upload ${plan.actions.length} item(s) to ${target}?`);
}

const EXPANSION_NOTE = {
  documented: "the client expands ${VAR} here (documented)",
  undocumented: "the client is reported to expand ${VAR} here, but does not document it",
  unsupported: "this configuration format is not rewritten yet",
  unknown: "unknown client — verify that it expands ${VAR} before rewriting",
};

function printAdoptionPlan(plan, requestedRewrites) {
  for (const item of plan.skipped) {
    console.log(`  [skipped] ${item.source}: ${item.reason}`);
  }
  if (plan.secrets.length === 0) {
    console.log("No hard-coded credential found in the MCP configuration.");
    return;
  }
  console.log(`Found ${plan.secrets.length} value(s) to adopt (values are never shown):`);
  for (const secret of plan.secrets) {
    console.log(`  ${secret.name} (${secret.value.length} characters)`);
    for (const occurrence of secret.occurrences) {
      const rewrite = requestedRewrites.includes(occurrence.source) ? "will rewrite" : "left as it is";
      console.log(`    ${occurrence.source} → ${occurrence.keyPath.join(".")}`);
      console.log(`      ${rewrite}; ${EXPANSION_NOTE[occurrence.expansion]}`);
    }
  }
}

async function resolveVaultAccess(url, root, flags) {
  const link = await readLink(root);
  const guid = typeof flags.get("--playbook") === "string" ? flags.get("--playbook") : link?.guid;
  if (!guid) {
    throw new Error("This project is not linked to a playbook. Run 'agentplaybooks pull <guid> --apply' first, or pass --playbook=<guid>.");
  }
  const playbookKey = await resolvePlaybookKey(url, guid);
  if (!playbookKey) {
    throw new Error(`No playbook key for ${guid}. Run 'agentplaybooks secrets login ${guid}', or set AGENTPLAYBOOKS_PLAYBOOK_KEY.`);
  }
  // The name only exists when the guid came from the link file; --playbook names
  // a playbook this directory knows nothing about.
  const name = guid === link?.guid ? (link?.name ?? null) : null;
  return { guid, playbookKey, name };
}

/**
 * Which playbook a command is about to write to, said out loud.
 *
 * The playbook is decided by the working directory, which is convenient until
 * it is wrong: run this one directory over and the credential lands in a
 * different vault. Naming the target before acting makes that visible while it
 * can still be stopped.
 */
function describeTarget({ guid, name }) {
  return name ? `${name} (${guid})` : guid;
}

async function runSecrets(url, flags, positional, rest) {
  const subcommand = positional[0];

  if (subcommand === "login") {
    const guid = positional[1];
    if (!guid) throw new Error("Usage: agentplaybooks secrets login <playbook-guid>");
    const key = process.env.AGENTPLAYBOOKS_PLAYBOOK_KEY
      || await promptForKey(`Paste a playbook API key for ${guid} with secrets:read (apb_...): `);
    if (!key.startsWith("apb_")) throw new Error("That does not look like a playbook API key (apb_...).");
    await listVaultSecrets(url, guid, key);
    await savePlaybookKey(url, guid, key);
    console.log(`Stored a playbook key for ${guid}. It is scoped to that playbook only.`);
    return;
  }

  // Argument shape is checked before any credential lookup: a typo should be
  // reported as a typo, not as a missing key.
  if (subcommand === "push") {
    if (!positional[1]) throw new Error("Usage: agentplaybooks secrets push <NAME> [path] [--from-env=<VAR>]");
    assertSecretName(positional[1]);
  }
  if (subcommand === "run" && rest.length === 0) {
    throw new Error("Usage: agentplaybooks secrets run [path] -- <command> [args...]");
  }

  const root = flags.has("--global")
    ? os.homedir()
    : path.resolve(subcommand === "push" ? (positional[2] ?? process.cwd()) : (positional[1] ?? process.cwd()));

  // Planning an adoption reads local files and talks to nobody, so it must not
  // demand a vault credential first. Everything else here needs the vault.
  const needsVault = subcommand !== "adopt" || flags.has("--apply");
  const vault = needsVault ? await resolveVaultAccess(url, root, flags) : { guid: null, playbookKey: null };
  const { guid, playbookKey } = vault;

  if (subcommand === "status") {
    const [manifestSecrets, vaultSecrets] = await Promise.all([
      readManifestSecrets(root),
      listVaultSecrets(url, guid, playbookKey),
    ]);
    const rows = reconcileSecrets(manifestSecrets, vaultSecrets, process.env);
    if (flags.has("--json")) {
      console.log(JSON.stringify(rows, null, 2));
      return;
    }
    if (rows.length === 0) {
      console.log("This playbook declares no secrets and the vault is empty.");
      return;
    }
    console.log(`Secrets for playbook ${guid} (values are never shown):`);
    for (const row of rows) {
      const state = [
        row.inEnvironment ? "set in this shell" : "not set here",
        row.inVault ? (row.revealable ? "in vault (revealable)" : "in vault (proxy only)") : "not in vault",
        ...(row.vaultOnly ? ["not referenced by the playbook"] : []),
        ...(row.required ? [] : ["optional"]),
      ].join(", ");
      console.log(`  ${row.name}: ${state}`);
    }
    const missing = rows.filter((row) => row.required && !row.inEnvironment && !row.inVault);
    if (missing.length > 0) {
      console.log("");
      console.log(`Needed but nowhere to be found: ${missing.map((row) => row.name).join(", ")}.`);
      console.log("Store one with: <value source> | agentplaybooks secrets push NAME");
    }
    return;
  }

  if (subcommand === "push") {
    const name = positional[1];
    const fromEnv = typeof flags.get("--from-env") === "string" ? flags.get("--from-env") : null;
    const { value, origin } = await resolveSecretValue({ fromEnv });
    const vaultSecrets = await listVaultSecrets(url, guid, playbookKey);
    const existing = vaultSecrets.find((secret) => secret.name === name);

    console.log(`About to store a secret in the playbook vault at ${url}:`);
    console.log(`  playbook: ${guid}`);
    console.log(`  name:     ${name}`);
    console.log(`  source:   ${origin} (${value.length} characters, not shown)`);
    console.log(`  action:   ${existing ? "rotate the existing secret" : "create a new secret"}`);
    console.log("The value is encrypted server-side and is not written to disk by this command.");
    if (existing?.allow_api_key_reveal) {
      console.log("Note: this secret has reveal enabled, so an API key with secrets:read can read the raw value.");
    }

    if (!flags.has("--yes") && !(await confirm("Store it?"))) {
      console.log("Nothing was sent.");
      return;
    }
    await createOrRotateSecret(url, guid, playbookKey, { name, value, existing: Boolean(existing) });
    console.log(existing ? `Rotated ${name}.` : `Stored ${name}.`);
    return;
  }

  if (subcommand === "adopt") {
    const inventory = await inventoryForAdoption({ global: flags.has("--global"), root });
    const prefix = typeof flags.get("--prefix") === "string" ? flags.get("--prefix") : "";
    const plan = planAdoption(inventory, { prefix });
    const requestedRewrites = typeof flags.get("--rewrite") === "string"
      ? flags.get("--rewrite").split(",").map((value) => value.trim()).filter(Boolean)
      : [];

    if (flags.has("--json")) {
      console.log(JSON.stringify(publicAdoption(plan), null, 2));
    } else {
      printAdoptionPlan(plan, requestedRewrites);
    }
    if (plan.secrets.length === 0) return;

    if (!flags.has("--apply")) {
      if (!flags.has("--json")) {
        console.log("");
        console.log("Nothing has been uploaded and no file has been changed.");
        console.log("Run again with --apply to store the values in the vault, and add");
        console.log("--rewrite=<file> for each file whose literal should become a ${VAR} reference.");
      }
      return;
    }

    const vaultSecrets = await listVaultSecrets(url, guid, playbookKey);
    const stored = new Set(vaultSecrets.map((secret) => secret.name));
    if (!flags.has("--yes") && !(await confirm(`Store ${plan.secrets.length} value(s) in the vault of ${guid}?`))) {
      console.log("Nothing was sent.");
      return;
    }

    for (const secret of plan.secrets) {
      assertSecretName(secret.name);
      await createOrRotateSecret(url, guid, playbookKey, {
        name: secret.name,
        value: secret.value,
        existing: stored.has(secret.name),
      });
      console.log(`${stored.has(secret.name) ? "Rotated" : "Stored"} ${secret.name}.`);
    }

    const configBySource = new Map(inventory.mcpConfigs.map((config) => [config.source, config]));
    for (const requested of requestedRewrites) {
      const affected = plan.secrets
        .flatMap((secret) => secret.occurrences.map((occurrence) => ({ ...occurrence, name: secret.name })))
        .filter((occurrence) => occurrence.source === requested);
      if (affected.length === 0) {
        console.log(`No adoptable value in '${requested}'; nothing rewritten.`);
        continue;
      }
      if (affected.some((occurrence) => occurrence.expansion === "unsupported")) {
        console.log(`Refusing to rewrite ${requested}: this client's configuration format is not rewritten yet.`);
        continue;
      }
      const config = configBySource.get(requested);
      const content = rewriteConfig(
        await readConfigForRewrite(config.absolutePath),
        affected[0].format,
        affected,
        affected.map((occurrence) => occurrence.name),
      );
      if (content === null) {
        console.log(`Could not rewrite ${requested} safely; left unchanged.`);
        continue;
      }
      await applyRewrite(config.absolutePath, content);
      console.log(`Rewrote ${requested} to reference ${affected.map((item) => `\${${item.name}}`).join(", ")}.`);
    }

    console.log("");
    console.log("The values are in the vault. Rotate them: they were on disk in plain text, so");
    console.log("they may also be in git history, shell history, and editor backups.");
    if (requestedRewrites.length > 0) {
      console.log("Provide them at runtime without writing them anywhere:");
      console.log("  apb secrets run -- <your client>");
    }
    return;
  }

  if (subcommand === "run") {
    const manifestSecrets = await readManifestSecrets(root);
    const names = manifestSecrets.map((secret) => secret.name);
    if (names.length === 0) {
      console.log("The playbook declares no secrets; running the command unchanged.");
    }
    const { injected, skipped } = await buildRunEnvironment(url, guid, playbookKey, names);
    const injectedNames = Object.keys(injected);
    if (injectedNames.length > 0) {
      console.log(`Injecting into the child process only: ${injectedNames.join(", ")}`);
    }
    for (const item of skipped) {
      console.log(`  skipped ${item.name}: ${item.reason}`);
    }
    const [command, ...commandArgs] = rest;
    const result = await runWithEnvironment(command, commandArgs, injected);
    if (result.signal) throw new Error(`${command} was terminated by ${result.signal}.`);
    process.exitCode = result.code;
    return;
  }

  throw new Error("Usage: agentplaybooks secrets <login|status|push|run|adopt> ...");
}

async function runAudit(url, flags, positional) {
  const subcommand = positional[0];
  if (!subcommand || !["export", "verify", "purge"].includes(subcommand)) {
    throw new Error("Usage: agentplaybooks audit <export|verify|purge> [guid] ...");
  }
  const apiKey = await requireUserKey(url);
  const guid = resolveAuditGuids(positional, flags);

  if (subcommand === "export") {
    const format = validateExportFormat(typeof flags.get("--format") === "string" ? flags.get("--format") : "jsonl");
    const query = { ...auditQueryFromFlags(flags), format };
    const guids = await collectExportGuids(url, apiKey, guid);
    if (guids.length === 0) throw new Error("No playbook GUID given, and the key cannot audit any playbook.");
    const chunks = [];
    for (const id of guids) {
      chunks.push(await fetchAuditExport(url, apiKey, id, query));
    }
    if (format === "csv" && chunks.length > 1) {
      const lines = chunks.flatMap((chunk, index) => {
        const parts = chunk.replace(/\n$/, "").split("\n");
        return index === 0 ? parts : parts.slice(1);
      });
      process.stdout.write(`${lines.join("\n")}\n`);
      return;
    }
    process.stdout.write(chunks.join(""));
    return;
  }

  if (subcommand === "verify") {
    const guids = guid ? [guid] : await collectExportGuids(url, apiKey, null);
    if (guids.length === 0) throw new Error("Pass a playbook GUID to verify.");
    let broken = false;
    const reports = [];
    for (const id of guids) {
      const report = await fetchAuditVerify(url, apiKey, id);
      reports.push({ guid: id, ...report });
      if (!report.ok) broken = true;
      if (!flags.has("--json")) {
        if (report.ok) console.log(`${id}: ok (${report.checked} entries)`);
        else {
          const link = report.first_broken_link || report.broken;
          console.log(`${id}: BROKEN at ${link?.id ?? "unknown"} (${link?.reason}: expected ${link?.expected}, got ${link?.actual})`);
        }
      }
    }
    if (flags.has("--json")) console.log(JSON.stringify(guid ? reports[0] : reports, null, 2));
    if (broken) process.exitCode = 1;
    return;
  }

  if (!guid) throw new Error("Usage: agentplaybooks audit purge <guid> [--days=N] [--yes]");
  const days = typeof flags.get("--days") === "string" ? Number(flags.get("--days")) : undefined;
  if (!flags.has("--yes")) {
    throw new Error("Refusing to purge audit logs without --yes.");
  }
  const result = await fetchAuditPurge(url, apiKey, guid, Number.isFinite(days) ? days : undefined);
  if (flags.has("--json")) console.log(JSON.stringify(result, null, 2));
  else console.log(`Purged ${result.purged ?? 0} audit log(s) for ${guid}.`);
}

export async function run(args) {
  const { command, flags, positional, rest } = parse(args);
  if (command === "--version") {
    console.log(JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")).version);
    return;
  }
  if (!command || flags.has("--help") || command === "help") {
    console.log(HELP);
    return;
  }

  if (command === "mcp" && positional[0] === "stdio") {
    for (const flag of flags.keys()) if (!["--url", "--key-env", "--key-header", "--allow-insecure-http", "--entra"].includes(flag)) throw new Error(`Unknown option ${flag} for mcp stdio.`);
    if (flags.has("--entra") && (flags.has("--key-env") || flags.has("--key-header"))) throw new Error("--entra replaces --key-env and --key-header.");
    // The instance is the MCP endpoint's origin: the Entra session is stored per instance.
    const entraBase = flags.has("--entra") ? new URL(String(flags.get("--url"))).origin : null;
    await runMcpStdio({
      url: flags.get("--url"), keyEnvVar: flags.get("--key-env"), keyHeader: flags.get("--key-header"), allowInsecureHttp: flags.has("--allow-insecure-http"),
      credential: entraBase ? async () => `Bearer ${await entraAccessToken(entraBase)}` : undefined,
    });
    return;
  }
  const common = ["--json", "--apply", "--url", "--profile", "--hermes-home"];
  const allowed = command === "connect" ? [...common, "--account", "--target", "--name", "--key-env", "--key-header"]
    : command === "memory" ? [...common, "--target", "--shared", "--team", "--allow-insecure-http"]
    : command === "sync" ? [...common.filter(x => x !== "--url"), "--global", "--target", "--include-vendored"]
    : command === "hermes" && ["setup", "doctor"].includes(positional[0]) ? [...common, "--tools-only", "--key-env", "--hermes-bin", "--allow-insecure-http", "--check"]
    : null;
  if (allowed) for (const flag of flags.keys()) if (!allowed.includes(flag)) throw new Error(`Unknown option ${flag} for ${command}.`);
  if (command === "sync" && (flags.has("--profile") || flags.has("--hermes-home")) && !String(flags.get("--target") ?? "").split(",").includes("hermes")) {
    throw new Error("--profile and --hermes-home require --target=hermes.");
  }
  if (command === "hermes" && ["setup", "doctor"].includes(positional[0])) {
    if (!positional[1]) throw new Error("Pass the playbook GUID.");
    if (positional[0] === "doctor" && (flags.has("--apply") || flags.has("--tools-only"))) throw new Error("hermes doctor is read-only; use hermes setup to apply changes.");
    const option = name => typeof flags.get(name) === "string" ? flags.get(name) : undefined;
    const options = { playbook: positional[1], profile: option("--profile"), hermesHome: option("--hermes-home"),
      url: option("--url"), keyEnvVar: option("--key-env"), hermesBin: option("--hermes-bin"),
      toolsOnly: flags.has("--tools-only"), allowInsecureHttp: flags.has("--allow-insecure-http") };
    const root = path.resolve(positional[2] ?? process.cwd());
    let plan, result, diagnostics, connection;
    if (positional[0] === "doctor") {
      // planConnect validates GUID and generates an endpoint without writing.
      const connect = await planConnect(root, { ...options, targets: ["hermes"] });
      diagnostics = await inspectHermes(root, options);
      if (flags.has("--check")) connection = await checkHermesTools(connect.entries[0].url, options);
      if (!diagnostics.nodeSupported || !diagnostics.hermesInstalled || !diagnostics.profileWritable || connect.conflicts.length) process.exitCode = 2;
      diagnostics.conflicts = connect.conflicts;
    } else {
      plan = await planHermesSetup(root, options);
      if (!flags.has("--json")) printHermesSetup(plan);
      if (flags.has("--apply")) result = await applyHermesSetup(plan);
      if ((flags.has("--check") || flags.has("--apply")) && !plan.conflicts.length) connection = await checkHermesTools(plan.entries[0].url, options);
      if (plan.conflicts.length) process.exitCode = 2;
    }
    if (connection && !connection.ok) process.exitCode = 2;
    const output = { ...(plan ? { plan: publicHermesSetup(plan) } : { diagnostics }), ...(result ? { result } : {}), ...(connection ? { connection } : {}) };
    if (flags.has("--json")) console.log(JSON.stringify(output, null, 2));
    else {
      if (diagnostics) console.log(JSON.stringify(diagnostics, null, 2));
      if (result) console.log(`Wrote ${result.written.length} files. Restart the selected gateway/profile to load the connection.`);
      if (connection) console.log(`MCP check: ${connection.status}${connection.ok ? ` (${connection.toolCount} tools on first page)` : "; check the key environment and service access"}.`);
    }
    return;
  }

  if (command === "hermes") {
    if (positional[0] !== "sync" || !positional[1]) {
      throw new Error("Usage: apb hermes sync <bundle-guid> [--memory=<guid>] [--apply]");
    }
    const option = (name) => typeof flags.get(name) === "string" ? flags.get(name) : undefined;
    const plan = await planHermesSync({
      bundle: positional[1],
      url: option("--url"),
      memory: option("--memory"),
      managedDir: option("--managed-dir"),
      hermesHome: option("--hermes-home"),
      hermesBin: option("--hermes-bin"),
      envFile: option("--env-file"),
      keyEnv: option("--key-env"),
      allowInsecureHttp: flags.has("--allow-insecure-http"),
    });
    if (flags.has("--json") && !flags.has("--apply")) console.log(JSON.stringify(publicSyncPlan(plan), null, 2));
    else if (!flags.has("--json")) printHermesSyncPlan(plan);
    if (flags.has("--apply")) {
      const result = await applyHermesSync(plan);
      if (flags.has("--json")) console.log(JSON.stringify({ plan: publicSyncPlan(plan), result }, null, 2));
      else {
        for (const entry of [...result.written, ...result.installed]) console.log(`Done: ${entry}`);
        for (const entry of result.plugins ?? []) console.log(`Plugin installed: ${entry}`);
        if (result.memory.length) console.log(`Personal memory configured for: ${result.memory.join(", ")}`);
        for (const failure of result.failures) console.log(`Failed: ${failure}`);
      }
      if (result.failures.length) process.exitCode = 2;
    }
    return;
  }

  if (command === "memory") {
    if (positional[0] !== "setup" || flags.get("--target") !== "hermes") {
      throw new Error("Usage: apb memory setup <guid> --target=hermes [--apply]");
    }
    const option = (name) => typeof flags.get(name) === "string" ? flags.get(name) : undefined;
    const plan = await planHermesMemory({ playbook: positional[1], hermesHome: option("--hermes-home"),
      profile: option("--profile"), sharedPlaybooks: option("--shared"), teamPlaybooks: option("--team"), url: option("--url"),
      allowInsecureHttp: flags.has("--allow-insecure-http") });
    if (flags.has("--json")) console.log(JSON.stringify({ ...plan, fileActions: plan.fileActions.map(withoutContent) }, null, 2));
    else printHermesMemoryPlan(plan);
    if (flags.has("--apply")) {
      const result = await applyHermesMemory(plan);
      if (!flags.has("--json")) for (const written of result.written) console.log(`Wrote: ${written}`);
    }
    if (plan.conflicts.length) process.exitCode = 2;
    return;
  }

  if (command === "doctor") {
    const target = flags.get("--target");
    if (target && target !== "ros2") throw new Error("Doctor's optional --target currently supports ros2 only.");
    if (target && flags.has("--global")) throw new Error("ROS 2 Doctor requires a project directory, not --global.");
    const report = flags.has("--global")
      ? await runGlobalDoctor({ includeVendored: flags.has("--include-vendored") })
      : await runDoctor(path.resolve(positional[0] ?? process.cwd()), { robotics: target === "ros2" });
    if (flags.has("--json")) console.log(JSON.stringify(publicReport(report), null, 2));
    else printDoctor(report);
    if (flags.has("--strict") && report.findings.some((item) => item.severity === "critical" || item.severity === "high")) {
      process.exitCode = 2;
    }
    return;
  }

  if (command === "sync") {
    const requestedTargets = typeof flags.get("--target") === "string"
      ? flags.get("--target").split(",").map((value) => value.trim()).filter(Boolean)
      : [];
    const options = {
      targets: requestedTargets,
      env: typeof flags.get("--hermes-home") === "string" ? { ...process.env, HERMES_HOME: flags.get("--hermes-home") } : process.env,
      includeVendored: flags.has("--include-vendored"),
      // `--profile <name>` writes into a Hermes bot or group profile instead of
      // the main one. Ignored by every other target, which has no such concept.
      hermesProfileName: typeof flags.get("--profile") === "string" ? flags.get("--profile") : "",
    };
    const plan = flags.has("--global")
      ? await planGlobalSync(options)
      : await planSync(path.resolve(positional[0] ?? process.cwd()), options);
    if (flags.has("--json")) {
      console.log(JSON.stringify({
        action: plan.action,
        changed: plan.changed,
        manifestPath: plan.manifestPath,
        manifest: plan.manifest,
        fileActions: plan.fileActions.map(withoutContent),
        conflicts: plan.conflicts,
        suggestedTargets: plan.suggestedTargets,
      }, null, 2));
    } else {
      printSyncPlan(plan);
    }
    if (flags.has("--apply")) {
      const result = await applySync(plan);
      if (!flags.has("--json")) {
        console.log(result.applied ? "Applied sync plan." : "No changes applied.");
        for (const written of result.written) console.log(`Wrote: ${written}`);
        if (result.backupPath) console.log(`Backup: ${result.backupPath}`);
        for (const backup of result.backups) console.log(`Backup: ${backup}`);
      }
    }
    return;
  }

  if (command === "plugin") {
    const subcommand = positional[0];
    let plan;
    if (subcommand === "export") {
      const root = path.resolve(positional[1] ?? process.cwd());
      const output = typeof flags.get("--output") === "string" ? path.resolve(flags.get("--output")) : undefined;
      plan = await planPluginExport(root, { output });
    } else if (subcommand === "import") {
      if (!positional[1]) throw new Error("Usage: agentplaybooks plugin import <plugin-directory> [path] [--apply]");
      plan = await planPluginImport(path.resolve(positional[1]), path.resolve(positional[2] ?? process.cwd()));
    } else {
      throw new Error("Usage: agentplaybooks plugin <export|import> ...");
    }
    if (flags.has("--json")) console.log(JSON.stringify(publicPluginPlan(plan), null, 2));
    else printPluginPlan(plan);
    if (flags.has("--apply")) {
      const result = await applyPluginPlan(plan);
      if (!flags.has("--json")) {
        console.log(result.applied ? "Applied Agent Plugins plan." : "No changes applied.");
        for (const written of result.written) console.log(`Wrote: ${written}`);
        for (const backup of result.backups) console.log(`Backup: ${backup}`);
      }
    }
    if (plan.conflicts.length > 0) process.exitCode = 2;
    return;
  }

  if (command === "connect") {
    const requestedTargets = typeof flags.get("--target") === "string"
      ? flags.get("--target").split(",").map((value) => value.trim()).filter(Boolean)
      : [];
    const account = flags.has("--account");
    const requestedPlaybooks = account ? [] : (positional[0]?.split(",") ?? []);
    const plan = await planConnect(path.resolve(positional[account ? 0 : 1] ?? process.cwd()), {
      account,
      profile: typeof flags.get("--profile") === "string" ? flags.get("--profile") : undefined,
      hermesHome: typeof flags.get("--hermes-home") === "string" ? flags.get("--hermes-home") : undefined,
      playbooks: requestedPlaybooks,
      targets: requestedTargets,
      name: typeof flags.get("--name") === "string" ? flags.get("--name") : undefined,
      keyEnvVar: typeof flags.get("--key-env") === "string" ? flags.get("--key-env") : undefined,
      keyHeader: typeof flags.get("--key-header") === "string" ? flags.get("--key-header") : undefined,
      url: typeof flags.get("--url") === "string" ? flags.get("--url") : undefined,
    });
    if (flags.has("--json")) {
      console.log(JSON.stringify({
        changed: plan.changed,
        scope: plan.scope,
        entries: plan.entries,
        url: plan.url,
        entryName: plan.entryName,
        keyEnvVar: plan.keyEnvVar,
        keyHeader: plan.keyHeader,
        keyPresentInEnvironment: plan.keyPresentInEnvironment,
        fileActions: plan.fileActions.map(withoutContent),
        conflicts: plan.conflicts,
      }, null, 2));
    } else {
      printConnectPlan(plan);
    }
    if (flags.has("--apply")) {
      const result = await applyConnect(plan);
      if (!flags.has("--json")) {
        console.log(result.applied ? "\nApplied." : "\nNo changes applied.");
        for (const written of result.written) console.log(`Wrote: ${written}`);
        for (const backup of result.backups) console.log(`Backup: ${backup}`);
      }
    }
    return;
  }

  const url = resolveBaseUrl(typeof flags.get("--url") === "string" ? flags.get("--url") : undefined);

  if (command === "connection") {
    if (positional[0] !== "check") throw new Error("Usage: apb connection check [--url=<base>] [--key-env=<VAR>] [--anonymous] [--json]");
    const keyEnv = flags.get("--key-env");
    if (keyEnv && (typeof keyEnv !== "string" || !/^[A-Z_][A-Z0-9_]*$/.test(keyEnv))) throw new Error("Invalid key environment variable name.");
    const apiKey = flags.has("--anonymous") ? undefined
      : keyEnv ? process.env[keyEnv] : await resolveApiKey(url);
    if (keyEnv && !apiKey && !flags.has("--anonymous")) throw new Error(`No credential available in ${keyEnv}.`);
    const report = await checkConnection(url, { apiKey });
    if (flags.has("--json")) console.log(JSON.stringify(report, null, 2));
    else printConnection(report);
    if (!report.ok) process.exitCode = 2;
    return;
  }

  if (command === "audit") {
    await runAudit(url, flags, positional);
    return;
  }

  if (command === "secrets") {
    await runSecrets(url, flags, positional, rest);
    return;
  }

  if (command === "login" && flags.has("--entra")) {
    const saved = await loginWithEntra(url, {
      openBrowser, log: line => console.error(line),
      loginHint: typeof flags.get("--login-hint") === "string" ? flags.get("--login-hint") : undefined,
    });
    console.log(`Signed in to ${url} as ${saved.user?.email || saved.user?.id} with Microsoft Entra ID.`);
    return;
  }

  if (command === "token" || command === "whoami") {
    if (!flags.has("--entra")) throw new Error(`Usage: agentplaybooks ${command} --entra [--url=<base>]`);
    if (command === "whoami") {
      const status = await entraStatus(url);
      if (flags.has("--json")) console.log(JSON.stringify(status, null, 2));
      else console.log(status.signedIn ? `${status.user?.email || status.user?.id} (Microsoft Entra ID, ${url})` : `Not signed in to ${url} with Microsoft Entra ID.`);
      if (!status.signedIn) process.exitCode = 1;
      return;
    }
    // For helpers (the Hermes memory provider) that need a bearer token: the
    // token goes to stdout only, so it can be captured without a shell echo.
    const session = await entraSession(url);
    if (flags.has("--json")) console.log(JSON.stringify(session));
    else process.stdout.write(session.access_token);
    return;
  }

  if (command === "login") {
    const apiKey = process.env.AGENTPLAYBOOKS_API_KEY
      || await promptForKey(`Paste your ${url} user API key (apb_...): `);
    if (!apiKey.startsWith("apb_")) throw new Error("That does not look like an AgentPlaybooks user API key (apb_...).");
    await verifyApiKey(url, apiKey);
    await saveApiKey(url, apiKey);
    console.log(`Stored API key for ${url}.`);
    return;
  }

  if (command === "logout" && flags.has("--entra")) {
    const removed = await logoutEntra(url);
    console.log(removed ? `Removed the Microsoft Entra ID sign-in for ${url}.` : `No Microsoft Entra ID sign-in stored for ${url}.`);
    return;
  }

  if (command === "logout") {
    const removed = await removeApiKey(url);
    console.log(removed ? `Removed API key for ${url}.` : `No stored API key for ${url}.`);
    if (process.env.AGENTPLAYBOOKS_API_KEY) console.log("AGENTPLAYBOOKS_API_KEY is still set in this process and overrides stored credentials. Unset it before signing in as another user. Host-managed plugin OAuth connections must be disconnected in that host's settings.");
    return;
  }

  if (command === "playbooks") {
    const apiKey = await requireApiKey(url);
    const playbooks = await listPlaybooks(url, apiKey);
    if (flags.has("--json")) {
      console.log(JSON.stringify(playbooks.map((p) => ({ id: p.id, guid: p.guid, name: p.name, visibility: p.visibility, skill_count: p.skill_count })), null, 2));
      return;
    }
    if (playbooks.length === 0) {
      console.log("No accessible playbooks.");
      return;
    }
    for (const playbook of playbooks) {
      console.log(`${playbook.guid}  ${playbook.name} (${playbook.visibility}, ${playbook.skill_count ?? 0} skill(s))`);
    }
    return;
  }

  if (command === "backups") {
    const guid = positional[0];
    if (!guid) throw new Error("Usage: agentplaybooks backups <guid> [--json]");
    const apiKey = await requireApiKey(url);
    const backups = await listBackups(url, apiKey, guid);
    if (flags.has("--json")) console.log(JSON.stringify(backups, null, 2));
    else if (backups.length === 0) console.log(`No central backups for '${guid}'.`);
    else for (const backup of backups) console.log(`${backup.id}  ${backup.created_at}  ${backup.file_count} files  ${backup.size_bytes} bytes`);
    return;
  }

  if (command === "export") {
    const kind = positional[0];
    if (kind !== "hermes") throw new Error("Usage: agentplaybooks export hermes <dir> [path]");
    const destination = positional[1];
    if (!destination) throw new Error("Usage: agentplaybooks export hermes <dir> [path]");
    const root = path.resolve(positional[2] ?? process.cwd());
    const plan = await planHermesExport(root, path.resolve(destination), {
      name: typeof flags.get("--name") === "string" ? flags.get("--name") : undefined,
      version: typeof flags.get("--version") === "string" ? flags.get("--version") : undefined,
    });

    if (flags.has("--json")) {
      console.log(JSON.stringify({
        destination: plan.destination,
        profileName: plan.profileName,
        playbook: plan.playbook,
        skills: plan.skills,
        files: plan.files.map(({ path: filePath }) => filePath),
      }, null, 2));
    } else {
      printHermesExportPlan(plan);
    }

    if (flags.has("--apply")) {
      const result = await applyHermesExport(plan);
      if (!flags.has("--json")) {
        console.log(`Wrote ${result.written.length} file(s) to ${plan.destination}.`);
        console.log("");
        console.log("Install it as a bot:");
        console.log(hermesInstallHint(plan));
      }
    } else if (!flags.has("--json")) {
      console.log(`No files have been written. Run again with --apply to write these to ${plan.destination}.`);
    }
    return;
  }

  if (command === "pull") {
    const ref = positional[0];
    if (!ref) throw new Error("Usage: agentplaybooks pull <id|guid> [path]");
    const root = path.resolve(positional[1] ?? process.cwd());
    const apiKey = await requireApiKey(url);
    const snapshotId = typeof flags.get("--snapshot") === "string" ? flags.get("--snapshot") : undefined;
    const plan = await planPull(root, ref, { url, apiKey, snapshotId });
    if (flags.has("--json")) {
      console.log(JSON.stringify({
        playbook: plan.playbook,
        snapshot: plan.snapshot ?? null,
        actions: plan.actions.map(withoutContent),
        conflicts: plan.conflicts,
      }, null, 2));
    } else {
      console.log(`Pull plan for '${plan.playbook.name}' (${plan.playbook.guid}):`);
      printRemotePlan("pull", plan);
    }
    if (flags.has("--apply")) {
      const result = await applyPull(root, plan);
      if (!flags.has("--json")) {
        for (const written of result.written) console.log(`Wrote: ${written}`);
        console.log(`Linked ${root} to playbook ${plan.playbook.guid}.`);
      }
    } else if (!flags.has("--json")) {
      console.log("No files have been changed. Run again with --apply to write these changes.");
    }
    return;
  }

  if (command === "push") {
    const global = flags.has("--global");
    const root = global ? os.homedir() : path.resolve(positional[0] ?? process.cwd());
    const apiKey = await requireApiKey(url);
    const plan = global
      ? await planGlobalPush({ url, apiKey, includeVendored: flags.has("--include-vendored") })
      : await planPush(root, { url, apiKey });
    if (flags.has("--json")) {
      console.log(JSON.stringify({
        scope: plan.scope,
        remote: plan.remote,
        actions: plan.actions,
        conflicts: plan.conflicts,
        warnings: plan.warnings,
      }, null, 2));
    } else {
      printPushScope(plan, root);
      console.log(plan.remote
        ? `Push plan for linked playbook '${plan.remote.name}' (${plan.remote.guid}):`
        : "Push plan (a new remote playbook will be created):");
      printRemotePlan("push", plan);
      console.log("Remote skills that no longer exist locally are left untouched.");
    }

    // An upload leaves this machine, so it is confirmed rather than assumed.
    // decidePush holds the rules; this branch only carries them out.
    const decision = decidePush({
      apply: flags.has("--apply"),
      yes: flags.has("--yes"),
      json: flags.has("--json"),
      interactive: Boolean(process.stdin.isTTY),
      actionCount: plan.actions.length,
    });
    let go = decision.upload;
    if (decision.reason === "ask") {
      go = await confirmPush(plan);
    } else if (!go && !flags.has("--json")) {
      console.log(decision.reason === "nothing-to-do"
        ? "Nothing to upload."
        : `Nothing has been uploaded. Pass --yes to push ${plan.actions.length} item(s).`);
    }
    if (!go) {
      if (decision.reason === "ask" && !flags.has("--json")) {
        console.log("Nothing has been uploaded.");
      }
      return;
    }
    const result = await applyPush(root, plan, { apiKey });
    if (!flags.has("--json")) {
      console.log(`Pushed to playbook '${result.name}' (${result.guid}).`);
    }
    return;
  }

  if (command === "auth") {
    const provider = positional[0];
    if (!provider) throw new Error("Usage: agentplaybooks auth <provider> [path]");
    const root = path.resolve(positional[1] ?? process.cwd());

    const template = await fetchTemplate(url, provider);
    const plan = planConsent(template);
    const vault = await resolveVaultAccess(url, root, flags);
    const { guid, playbookKey } = vault;

    // Stated before anything is obtained or stored: this command ends in a
    // credential being written, and the directory chose the destination.
    console.log(`Connecting ${template.name} to ${describeTarget(vault)}.`);

    // What the playbook already knows: the client id from its MCP server
    // config, and whether the client secret is in the vault. Both are worth
    // having before a browser opens.
    const state = await fetchConnectionState(url, guid, playbookKey, plan.templateId);
    const blocked = checkPrerequisites(state);
    if (blocked) throw new Error(blocked);

    // The client id names an OAuth app the person registered themselves — the
    // catalogue holds only a placeholder, because there is no shared app to
    // point at. It is not a secret, so a flag or the environment is fine, and
    // the configured value means it need not be given at all.
    const chosen = chooseClientId({
      flagValue: typeof flags.get("--client-id") === "string" ? flags.get("--client-id") : null,
      envValue: process.env.AGENTPLAYBOOKS_OAUTH_CLIENT_ID,
      configured: state.client_id,
    });
    const clientId = chosen.clientId
      || await promptForLine(`Client ID for your ${template.name} OAuth app: `);
    if (!clientId) throw new Error("A client ID is required.");
    if (chosen.source === "playbook") {
      console.log(`Using the client ID configured on this playbook's ${template.name} server.`);
    }

    // The client secret is never handled here. It lives in the vault and the
    // server reads it to complete the exchange, so it does not transit this
    // machine at all — and neither does the refresh token that comes back.
    if (state.client_secret_secret) {
      console.log(`${state.client_secret_secret} will be read from the vault of ${guid}; it is not needed here.`);
    }
    if (state.refresh_secret_present) {
      console.log(`${state.refresh_secret} already exists and will be replaced.`);
    }

    const result = await completeConsentViaServer(plan, {
      url,
      guid,
      playbookKey,
      clientId,
      openBrowser,
      log: (line) => console.log(line),
    });

    console.log(result.rotated
      ? `Rotated ${result.stored} in the vault of ${guid}.`
      : `Stored ${result.stored} in the vault of ${guid}.`);
    console.log("The refresh token was exchanged server-side and never reached this machine.");
    return;
  }

  throw new Error(`Unknown command '${command}'.\n\n${HELP}`);
}
