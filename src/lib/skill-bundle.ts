/**
 * Bundle references: how a skill points at code too large to store beside it.
 *
 * A skill's attachments are capped in count, size and depth (see
 * `ATTACHMENT_LIMITS`), which suits references and small scripts but not a robot
 * skill that ships perception, kinematics and calibration code. Such a skill
 * keeps its `SKILL.md` here and names the code in the frontmatter:
 *
 *   bundle:
 *     repository: https://github.com/unitreerobotics/unitree_robotskills
 *     commit: 30087851a2ef1548a9488719763083a18cd6e7c0
 *     path: skills/r17a-marker-sort
 *     license: Apache-2.0
 *
 * The commit must be a full hash. A branch or tag can be moved after the skill
 * was reviewed, and this code may drive hardware. `include` lists further paths
 * of the same repository, for a skill that links to a sibling's files.
 *
 * Code that is not in Git comes as one .zip or .tar.gz instead: either an https
 * URL with its SHA-256, or the name of an archive uploaded to this playbook on a
 * self-hosted instance (see bundle-store.ts), whose name is its SHA-256:
 *
 *   bundle:
 *     archive: https://example.org/skills/pour-tea.zip
 *     sha256: 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
 *
 * An OpenSauce skill release is an archive URL too, downloaded with the
 * consumer's own OpenSauce token (see OPENSAUCE_RELEASE).
 *
 * Nothing here is fetched by the server: the consumer runs the commands, on the
 * machine where the code is needed.
 */
import { parseDocument } from "yaml";
import { splitFrontmatter } from "@/lib/skill-markdown";

type BundleLocation = {
  /** The skill's directory inside the repository or archive; absent means its root. */
  path?: string;
  license?: string;
};

export type GitBundle = BundleLocation & {
  /** https clone URL, without credentials. */
  repository: string;
  /** Full lowercase commit hash (SHA-1 or SHA-256). */
  commit: string;
  /** Further repository paths the skill needs, such as a sibling it links to. */
  include?: string[];
};

export type ArchiveBundle = BundleLocation & {
  /** https URL, or `<sha256>.zip` / `<sha256>.tar.gz` for one stored in the playbook. */
  archive: string;
  sha256: string;
};

export type SkillBundle = GitBundle | ArchiveBundle;

export type ResolvedSkillBundle = SkillBundle & {
  /** Where a person can read or download the pinned code. */
  url: string;
  /** Shell commands that place only this bundle on disk. */
  fetch: string[];
  /** The bundle's directory once fetched. Relative links in SKILL.md start here. */
  directory: string;
};

const MAX_URL_LENGTH = 512;
const MAX_PATH_LENGTH = 256;
const MAX_LICENSE_LENGTH = 100;
const MAX_INCLUDES = 20;

// These values end up in shell commands an agent will run, so the accepted
// characters are the ones that mean nothing to a shell. A segment cannot start
// with "-", which git would read as an option.
const REPOSITORY = /^https:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?(?:\/[A-Za-z0-9_.][A-Za-z0-9_.-]*)+$/;
const BUNDLE_PATH = /^[A-Za-z0-9_.][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9_.][A-Za-z0-9_.-]*)*$/;
const COMMIT = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const SHA256 = /^[0-9a-f]{64}$/;
const ARCHIVE_EXTENSION = /\.(?:zip|tar\.gz|tgz)$/;
/**
 * A skill release on OpenSauce: always a .zip, though the URL does not say so,
 * and served only to a signed-in account. Matching the whole URL is what keeps
 * the consumer's token safe: a skill's author can choose neither where it is
 * sent nor which variable is read.
 */
const OPENSAUCE_RELEASE = /^https:\/\/robot-opensauce\.com\/api\/skills\/OS-\d+\/versions\/\d+\.\d+\.\d+\/archive$/;
/** The name an uploaded archive is stored and referenced under. */
export const STORED_ARCHIVE = /^([0-9a-f]{64})\.(?:zip|tar\.gz)$/;

export type BundleParseResult = { bundle: SkillBundle | null; errors: string[] };

/**
 * This instance's origin. When the build was not told (NEXT_PUBLIC_APP_URL), the
 * consumer's shell supplies it: falling back to the hosted site, as other links
 * do, would send a private instance's API key there.
 */
function instanceUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") || "$AGENTPLAYBOOKS_URL";
}

/** A parseable https URL made only of shell-safe characters. */
function isHttpsUrl(value: string): boolean {
  return value.length <= MAX_URL_LENGTH && REPOSITORY.test(value) && !hasDotSegment(value) && URL.canParse(value);
}

function hasDotSegment(value: string): boolean {
  return value.split("/").some((segment) => segment === "." || segment === "..");
}

function isBundlePath(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_PATH_LENGTH && BUNDLE_PATH.test(value) && !hasDotSegment(value);
}

function cleanPath(value: unknown): unknown {
  return typeof value === "string" ? value.trim().replace(/\/+$/, "") : value;
}

function parseArchive(fields: Record<string, unknown>, errors: string[]): Pick<ArchiveBundle, "archive" | "sha256"> {
  const archive = typeof fields.archive === "string" ? fields.archive.trim() : "";
  const declared = typeof fields.sha256 === "string" ? fields.sha256.trim().toLowerCase().replace(/^sha256:/, "") : fields.sha256;
  if (fields.repository != null || fields.commit != null || fields.include != null) {
    errors.push("bundle: use either repository and commit, or archive, not both");
  }

  const stored = archive.match(STORED_ARCHIVE);
  if (stored) {
    if (declared != null && declared !== stored[1]) errors.push("bundle.sha256: does not match the stored archive's name");
    return { archive, sha256: stored[1] };
  }
  if (!isHttpsUrl(archive) || !(ARCHIVE_EXTENSION.test(archive) || OPENSAUCE_RELEASE.test(archive))) {
    errors.push("bundle.archive: expected an https URL ending in .zip, .tar.gz or .tgz, an OpenSauce release URL, or the name of an archive stored in this playbook");
  }
  if (typeof declared !== "string" || !SHA256.test(declared)) {
    errors.push("bundle.sha256: required for an archive URL (64 hexadecimal characters)");
  }
  return { archive, sha256: String(declared) };
}

/** Validate an already-decoded `bundle` value. */
export function parseSkillBundle(raw: unknown): BundleParseResult {
  if (raw === undefined || raw === null) return { bundle: null, errors: [] };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { bundle: null, errors: ["bundle: expected an object with repository and commit, or archive"] };
  }

  const fields = raw as Record<string, unknown>;
  const errors: string[] = [];

  let path: string | undefined;
  if (fields.path !== undefined && fields.path !== null) {
    path = cleanPath(fields.path) as string;
    if (!isBundlePath(path)) errors.push("bundle.path: expected a directory relative to the bundle's root");
  }

  let license: string | undefined;
  if (fields.license !== undefined && fields.license !== null) {
    license = typeof fields.license === "string" ? fields.license.replace(/\s+/g, " ").trim() : "";
    if (license.length === 0 || license.length > MAX_LICENSE_LENGTH) {
      errors.push(`bundle.license: expected text of at most ${MAX_LICENSE_LENGTH} characters`);
    }
  }
  const location = { ...(path ? { path } : {}), ...(license ? { license } : {}) };

  if (fields.archive !== undefined && fields.archive !== null) {
    const archive = parseArchive(fields, errors);
    return errors.length > 0 ? { bundle: null, errors } : { bundle: { ...archive, ...location }, errors: [] };
  }

  const repository = typeof fields.repository === "string"
    ? fields.repository.trim().replace(/\/+$/, "")
    : "";
  if (!isHttpsUrl(repository)) {
    errors.push("bundle.repository: expected an https repository URL without credentials");
  }

  const commit = typeof fields.commit === "string" ? fields.commit.trim().toLowerCase() : "";
  if (!COMMIT.test(commit)) {
    errors.push("bundle.commit: expected a full commit hash (40 or 64 hexadecimal characters), not a branch, tag or short hash");
  }

  let include: string[] | undefined;
  if (fields.include !== undefined && fields.include !== null) {
    const list = Array.isArray(fields.include) ? fields.include.map(cleanPath) : [fields.include];
    if (!path || !Array.isArray(fields.include) || list.length > MAX_INCLUDES || !list.every(isBundlePath)) {
      errors.push(`bundle.include: expected a list of at most ${MAX_INCLUDES} paths relative to the repository root, next to path`);
    } else if (list.length > 0) {
      include = list;
    }
  }

  if (errors.length > 0) return { bundle: null, errors };
  return {
    bundle: { repository, commit, ...location, ...(include ? { include } : {}) },
    errors: [],
  };
}

/**
 * The `bundle` block of a `SKILL.md` document. As with demonstrations,
 * frontmatter that does not parse as YAML is not this reader's error to report.
 */
export function readSkillBundle(content: string | null | undefined): BundleParseResult {
  const { block, hasFrontmatter } = splitFrontmatter(content);
  if (!hasFrontmatter || block.trim().length === 0) return { bundle: null, errors: [] };

  const document = parseDocument(block, { strict: false });
  if (document.errors.length > 0) return { bundle: null, errors: [] };

  const raw = document.toJS({ maxAliasCount: 100 }) as unknown;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { bundle: null, errors: [] };
  return parseSkillBundle((raw as Record<string, unknown>).bundle);
}

/** What is wrong with a document's `bundle` block, or null when nothing is. */
export function bundleError(content: string | null | undefined): string | null {
  const { errors } = readSkillBundle(content);
  return errors.length === 0 ? null : `Invalid bundle frontmatter — ${errors.join("; ")}`;
}

/** `bundleError` for callers whose failure path is an exception. */
export function assertValidBundle(content: string | null | undefined): void {
  const error = bundleError(content);
  if (error) throw new Error(error);
}

function repositoryUrl({ repository, commit, path }: GitBundle): string {
  const base = repository.replace(/\.git$/, "");
  const suffix = path ? `/${path}` : "";
  const host = new URL(base).hostname;
  if (host === "github.com") return `${base}/tree/${commit}${suffix}`;
  if (host === "gitlab.com") return `${base}/-/tree/${commit}${suffix}`;
  return base;
}

function resolveArchive(bundle: ArchiveBundle, playbook: string): ResolvedSkillBundle {
  const stored = STORED_ARCHIVE.test(bundle.archive);
  const url = stored
    ? `${instanceUrl()}/api/playbooks/${encodeURIComponent(playbook)}/bundles/${bundle.archive}`
    : bundle.archive;
  const target = `bundle-${bundle.sha256.slice(0, 12)}`;
  const openSauce = OPENSAUCE_RELEASE.test(bundle.archive);
  const zip = openSauce || bundle.archive.endsWith(".zip");
  const file = `${target}${zip ? ".zip" : ".tar.gz"}`;
  // Each key goes only to the service that issued it, never to another URL the
  // skill's author chose. OpenSauce redirects are not followed for that reason.
  const options = stored ? '-fL -H "Authorization: Bearer $AGENTPLAYBOOKS_API_KEY"'
    : openSauce ? '-f -H "Authorization: Bearer $OPENSAUCE_TOKEN"'
    : "-fL";
  return {
    ...bundle,
    url,
    fetch: [
      `curl ${options} -o ${file} ${url}`,
      `echo "${bundle.sha256}  ${file}" | sha256sum -c - && mkdir -p ${target} && `
        + (zip ? `unzip -q -o ${file} -d ${target}` : `tar -xzf ${file} -C ${target}`),
    ],
    directory: bundle.path ? `${target}/${bundle.path}` : target,
  };
}

/**
 * A bundle with its link and fetch commands worked out.
 *
 * The clone downloads no file contents, and the checkout then downloads only the
 * ones under `path`, so one skill from a large library stays small. Cloning
 * rather than fetching the hash directly also means the commit has to be on one
 * of the repository's own branches or tags: GitHub will serve a commit from
 * anyone's fork through the parent repository's URL. Skills from one repository
 * share the clone.
 *
 * `playbook` is the GUID or id of the playbook the skill belongs to; a stored
 * archive is downloaded from there.
 */
export function resolveSkillBundle(bundle: SkillBundle, playbook: string): ResolvedSkillBundle {
  if ("archive" in bundle) return resolveArchive(bundle, playbook);
  const name = bundle.repository.replace(/\.git$/, "").split("/").pop() as string;
  const target = `${name}-${bundle.commit.slice(0, 12)}`;
  return {
    ...bundle,
    url: repositoryUrl(bundle),
    fetch: [
      `[ -d ${target} ] || git clone --filter=blob:none --no-checkout ${bundle.repository} ${target}`,
      `git -C ${target} checkout ${bundle.commit} -- ${[bundle.path ?? ".", ...(bundle.include ?? [])].join(" ")}`,
    ],
    directory: bundle.path ? `${target}/${bundle.path}` : target,
  };
}

/** The bundle of a skill as markdown, or an empty string when it has none. */
export function skillBundleMarkdown(
  content: string | null | undefined,
  playbook: string,
  options: { headingLevel?: number } = {},
): string {
  const { bundle } = readSkillBundle(content);
  if (!bundle) return "";
  const resolved = resolveSkillBundle(bundle, playbook);
  const pinned = "commit" in bundle ? `commit [\`${bundle.commit.slice(0, 12)}\`]` : `SHA-256 [\`${bundle.sha256.slice(0, 12)}\`]`;
  const level = Math.min(Math.max(options.headingLevel ?? 3, 1), 6);
  return [
    `${"#".repeat(level)} Code bundle`,
    "",
    `This skill's code is fetched separately. It is pinned to ${pinned}(${resolved.url})`
      + `${resolved.license ? ` (${resolved.license})` : ""}. Review it before running it.`,
    "",
    "```bash",
    ...resolved.fetch,
    "```",
    "",
    `Relative links in the skill start from \`${resolved.directory}/\`.`,
  ].join("\n");
}
