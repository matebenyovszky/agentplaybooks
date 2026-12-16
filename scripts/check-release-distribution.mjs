import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { parse } from "yaml";

const root = resolve(import.meta.dirname, "..");
const read = async path => readFile(resolve(root, path), "utf8");
const json = async path => JSON.parse(await read(path));
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

const cli = await json("packages/cli/package.json");
const packageLock = await json("packages/cli/package-lock.json");
const portable = await json("packages/cli/plugin.json");
const mcp = await json("packages/cli/mcp.json");
const registry = await json("server.json");
const variants = await Promise.all([
  "packages/cli/.codex-plugin/plugin.json",
  "packages/cli/.claude-plugin/plugin.json",
  "packages/cli/.cursor-plugin/plugin.json",
  ".claude-plugin/marketplace.json",
  ".cursor-plugin/marketplace.json",
].map(json));

const apiContract = await json("src/lib/api-contract.json");
const pluginApi = await json("packages/cli/skills/agentplaybooks/references/api-compatibility.json");
const semver = value => typeof value === "string" && /^\d+\.\d+\.\d+$/.test(value);
const compare = (left, right) => {
  const a = left.split(".").map(Number); const b = right.split(".").map(Number);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
};
check(semver(apiContract.api_version), "API contract must have a SemVer revision.");
check(apiContract.versions?.[String(apiContract.default_major)] === apiContract.api_version, "Default API major and revision disagree.");
check(apiContract.unversioned_alias_major === 1, "Unversioned legacy endpoints must remain pinned to API v1.");
check(pluginApi.schema_version === 1, "Unsupported plugin API compatibility manifest schema.");
check(apiContract.supported_majors.includes(pluginApi.api.major), "Plugin requires an unsupported API major.");
check(semver(pluginApi.api.minimum_version) && semver(pluginApi.api.maximum_version_exclusive), "Plugin API bounds must be SemVer.");
const selectedApiVersion = apiContract.versions?.[String(pluginApi.api.major)];
check(semver(selectedApiVersion), "Missing revision for the plugin’s required API major.");
if (semver(selectedApiVersion) && semver(pluginApi.api.minimum_version) && semver(pluginApi.api.maximum_version_exclusive)) {
  check(compare(selectedApiVersion, pluginApi.api.minimum_version) >= 0 && compare(selectedApiVersion, pluginApi.api.maximum_version_exclusive) < 0, "Server API falls outside the plugin compatibility range.");
}
for (const [feature, since] of Object.entries(pluginApi.optional_features)) {
  check(apiContract.features[feature] === since, `Plugin and server disagree on API feature ${feature}.`);
}
check(pluginApi.rest_base_path === `/api/v${pluginApi.api.major}`, "Plugin REST path must pin its API major.");
check(pluginApi.mcp_endpoint === mcp.mcpServers?.["agentplaybooks-account"]?.url, "API compatibility manifest must preserve the OAuth MCP resource URL.");

check(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(cli.version), "CLI version must be SemVer.");
check(packageLock.version === cli.version, "CLI package-lock version differs.");
check(packageLock.packages?.[""]?.version === cli.version, "CLI package-lock root package version differs.");
const webLock = await json("package-lock.json");
for (const dependency of ["@emnapi/core", "@emnapi/runtime", "@emnapi/wasi-threads"]) {
  check(Boolean(webLock.packages?.[`node_modules/${dependency}`]), `Root lockfile lost Linux/WASM optional dependency ${dependency}.`);
}
check(portable.version === cli.version, "Portable plugin version differs.");
check(registry.version === cli.version, "MCP Registry version differs.");
for (const [index, manifest] of variants.entries()) {
  const version = index < 3 ? manifest.version : manifest.plugins?.[0]?.version;
  check(version === cli.version, `Plugin/marketplace manifest ${index + 1} version differs.`);
}
check(portable.$schema === "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json", "Missing Agent Plugins 1.0 schema.");
check(mcp.$schema === "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json", "Missing portable MCP schema.");
check(mcp.mcpServers?.["agentplaybooks-account"]?.url === registry.remotes?.[0]?.url, "Portable and registry MCP URLs differ.");
check(cli.files.includes("plugin.json") && cli.files.includes("mcp.json") && cli.files.includes("assets"), "Portable files are missing from the npm package allowlist.");
const webIcon = (await read("public/icon.svg")).replace(/\r\n/g, "\n");
const pluginIcon = (await read("packages/cli/assets/icon.svg")).replace(/\r\n/g, "\n");
check(webIcon === pluginIcon, "Plugin logo differs from the website logo.");
const claudePluginIcon = (await read("plugins/agentplaybooks/assets/icon.svg")).replace(/\r\n/g, "\n");
check(webIcon === claudePluginIcon, "Claude plugin icon differs from the website logo.");
const claudePlugin = await json("plugins/agentplaybooks/.claude-plugin/plugin.json");
// Claude's plugin listing takes a square PNG or JPEG, 512–2048 px a side and
// under 2 MB, and refuses SVG: an SVG icon shows the generic placeholder on
// claude.ai. scripts/render-plugin-icon.mjs renders it from public/icon.svg.
const pngSize = bytes => bytes.length >= 24 && bytes.toString("latin1", 1, 4) === "PNG"
  ? { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
  : null;
for (const [name, folder, manifest] of [
  ["Claude plugin", "plugins/agentplaybooks", claudePlugin],
  ["CLI Claude plugin", "packages/cli", variants[1]],
]) {
  check(manifest.icon === "./.claude-plugin/icon.png", `${name} must declare its PNG icon for the plugin directory.`);
  const icon = await readFile(resolve(root, folder, ".claude-plugin/icon.png")).catch(() => null);
  const size = icon && pngSize(icon);
  check(Boolean(size) && size.width === size.height && size.width >= 512 && size.width <= 2048 && icon.length < 2 * 1024 * 1024,
    `${name} icon must be a square PNG of 512–2048 px under 2 MB; run node scripts/render-plugin-icon.mjs.`);
  check(manifest.privacyPolicyUrl === "https://agentplaybooks.ai/privacy" && manifest.termsOfServiceUrl === "https://agentplaybooks.ai/terms",
    `${name} must link the privacy policy and terms; the directory requires them for a remote MCP server.`);
}
check(portable.extensions?.["com.openai"]?.interface?.logo === "./assets/icon.svg", "Plugin logo path differs.");
check(portable.extensions?.["com.openai"]?.interface?.composerIcon === "./assets/icon.svg", "Plugin composer icon path differs.");
check(variants[0].interface?.logo === "./assets/icon.svg", "Codex compatibility logo path differs.");
check(variants[0].interface?.composerIcon === "./assets/icon.svg", "Codex compatibility composer icon path differs.");
for (const [name, metadata] of [
  ["Agent Plugins", portable.extensions?.["com.openai"]?.interface],
  ["Codex compatibility", variants[0].interface],
]) {
  check(typeof metadata?.shortDescription === "string" && metadata.shortDescription.length > 0 &&
    [...metadata.shortDescription].length <= 30, `${name} subtitle must fit the OpenAI directory's 30-character limit.`);
}
// A root plugin.json with extensions["com.openai"] replaces the .codex-plugin
// overlay rather than merging with it, so the two must say the same thing.
check(JSON.stringify(portable.extensions?.["com.openai"]?.interface) === JSON.stringify(variants[0].interface),
  "Agent Plugins and Codex compatibility interfaces differ; the root one is what OpenAI reads.");
check(variants[2].logo === "assets/agentplaybooks-mark.svg", "Cursor plugin logo path differs.");
check(variants[4].plugins?.[0]?.logo === "packages/cli/assets/agentplaybooks-mark.svg", "Cursor marketplace logo path differs.");
// The Claude directory plugin (plugins/agentplaybooks) is a separate, lean
// folder: the directory holds a bundled CLI and a lockfile for manual review, so
// it runs the published CLI through `npx` instead. That makes the pinned version
// the thing that can silently go stale — a release that bumps the CLI but not
// the pin would ship commands documented against one version and running
// another. Every pin, and the manifest, must move with the CLI.
const directoryPlugin = await json("plugins/agentplaybooks/.claude-plugin/plugin.json");
check(directoryPlugin.version === cli.version, "Claude directory plugin version differs.");
check(
  directoryPlugin.mcpServers?.["agentplaybooks-account"]?.url === registry.remotes?.[0]?.url,
  "Claude directory plugin MCP URL differs from the registry.",
);
// The plugin's local server names the `login` command in its messages and
// reports a version of its own, so both move with the CLI as well.
const localServer = await read("plugins/agentplaybooks/server/servers.mjs");
check(
  localServer.match(/^const VERSION = "([^"]+)";\r?$/m)?.[1] === cli.version,
  "Claude plugin's local server reports a version other than the CLI's.",
);
for (const file of [
  "plugins/agentplaybooks/README.md",
  "plugins/agentplaybooks/commands/doctor.md",
  "plugins/agentplaybooks/commands/sync.md",
  "plugins/agentplaybooks/skills/agentplaybooks-cli/SKILL.md",
  "plugins/agentplaybooks/server/servers.mjs",
]) {
  const pins = [...(await read(file)).matchAll(/@agentplaybooks\/cli@([0-9A-Za-z.+-]+)/g)].map(match => match[1]);
  check(pins.length > 0, `${file} no longer pins the CLI version.`);
  for (const pin of pins) check(pin === cli.version, `${file} pins @agentplaybooks/cli@${pin}, not ${cli.version}.`);
}
// The 0.6.0 login prompt echoes a pasted key; later releases read it without
// echo (#188). The docs warn about it in prose, which no pin check moves, so
// past 0.6.0 the warning has to go: the prompt simply does not show the key.
if (cli.version !== "0.6.0") {
  for (const [file, warning] of [
    ["plugins/agentplaybooks/README.md", /The \S+ prompt shows the key/],
    ["public/docs/claude.md", /The \S+ prompt shows the key/],
    ["public/docs/claude.hu.md", /A \S+ CLI promptja kiírja/],
  ]) {
    check(!warning.test((await read(file)).replace(/\s+/g, " ")), `${file} still says the login prompt shows the key; past 0.6.0 it does not.`);
  }
}

// Hermes packages and installer instructions must describe the same release.
const memoryManifest = await read("packages/hermes-memory/agentplaybooks/plugin.yaml");
const memoryProject = await read("packages/hermes-memory/pyproject.toml");
const memoryVersion = memoryManifest.match(/^version: (.+)$/m)?.[1];
check(memoryVersion === memoryProject.match(/^version = "(.+)"$/m)?.[1], "Hermes memory package versions differ.");
check(memoryManifest.includes('name: agentplaybooks-memory'), "Hermes memory install name differs.");
check(memoryManifest.includes('requires_hermes: ">=0.22.4"'), "Hermes memory requires the previous_content contract (0.22.4+).");
for (const file of [
  "public/docs/hermes-portable-agents.md", "public/docs/hermes-portable-agents.hu.md",
  "public/docs/hermes-portable-agents.de.md", "public/docs/hermes-portable-agents.es.md",
  // Copy-paste install and login commands; they drifted to 0.8.1 and 0.9.0 before
  // these lines were checked.
  ...["", ".hu", ".de", ".es"].flatMap(lang => [`public/docs/hermes-memory${lang}.md`, `public/docs/claude${lang}.md`]),
  "packages/hermes-portable/agentplaybooks-tools/README.md",
  "packages/hermes-portable/agentplaybooks-tools/skills/agentplaybooks-tools/SKILL.md",
]) {
  const pins = [...(await read(file)).matchAll(/@agentplaybooks\/cli@([0-9A-Za-z.+-]+)/g)].map(match => match[1]);
  check(pins.length > 0 && pins.every(pin => pin === cli.version), `${file} must pin the current CLI.`);
}
for (const file of ["packages/cli/src/hermes-memory.js", "packages/cli/scripts/build.mjs"]) {
  check((await read(file)).includes('"recall.py"'), `${file} must include the memory recall module.`);
}
// Raise HERMES_STABLE with each Hermes release we verify; the minimum moves only
// when a plugin starts to need a newer host contract (requires_hermes above).
const HERMES_MINIMUM = "v0.22.4";
const HERMES_STABLE = "v1.0.4";
for (const name of ["hermes-memory", "hermes-tools"]) {
  const workflow = await read(`.github/workflows/${name}.yml`);
  check(workflow.includes(`.github/workflows/${name}.yml`), `${name} workflow must trigger on its own changes.`);
  const hermesRefs = parse(workflow).jobs.compatibility.strategy.matrix.hermes;
  check([HERMES_MINIMUM, HERMES_STABLE, "main"].every(ref => hermesRefs.includes(ref)), `${name} workflow must check the minimum supported version (${HERMES_MINIMUM}), current stable (${HERMES_STABLE}) and upstream main.`);
}

const skillNames = await readdir(resolve(root, "packages/cli/skills"));
check(skillNames.length > 0, "No skills included in npm plugin.");

if (failures.length) {
  for (const failure of failures) process.stderr.write(`FAIL ${failure}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`Release distribution manifests aligned at ${cli.version}; logo and ${skillNames.length} skill directory entries checked. API ${selectedApiVersion} satisfies >=${pluginApi.api.minimum_version} <${pluginApi.api.maximum_version_exclusive}.\n`);
}
