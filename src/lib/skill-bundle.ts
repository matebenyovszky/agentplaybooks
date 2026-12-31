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
 * was reviewed, and this code may drive hardware.
 *
 * Nothing here is fetched by the server: the consumer runs the commands, on the
 * machine where the code is needed.
 */
import { parseDocument } from "yaml";
import { splitFrontmatter } from "@/lib/skill-markdown";

export type SkillBundle = {
  /** https clone URL, without credentials. */
  repository: string;
  /** Full lowercase commit hash (SHA-1 or SHA-256). */
  commit: string;
  /** The skill's directory inside the repository; absent means its root. */
  path?: string;
  license?: string;
};

export type ResolvedSkillBundle = SkillBundle & {
  /** Where a person can read the pinned code. */
  url: string;
  /** Shell commands that place only this bundle on disk. */
  fetch: string[];
  /** The bundle's directory once fetched. Relative links in SKILL.md start here. */
  directory: string;
};

const MAX_URL_LENGTH = 512;
const MAX_PATH_LENGTH = 256;
const MAX_LICENSE_LENGTH = 100;

// These values end up in shell commands an agent will run, so the accepted
// characters are the ones that mean nothing to a shell. A segment cannot start
// with "-", which git would read as an option.
const REPOSITORY = /^https:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?(?:\/[A-Za-z0-9_.][A-Za-z0-9_.-]*)+$/;
const BUNDLE_PATH = /^[A-Za-z0-9_.][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9_.][A-Za-z0-9_.-]*)*$/;
const COMMIT = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

export type BundleParseResult = { bundle: SkillBundle | null; errors: string[] };

function hasDotSegment(value: string): boolean {
  return value.split("/").some((segment) => segment === "." || segment === "..");
}

/** Validate an already-decoded `bundle` value. */
export function parseSkillBundle(raw: unknown): BundleParseResult {
  if (raw === undefined || raw === null) return { bundle: null, errors: [] };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { bundle: null, errors: ["bundle: expected an object with repository and commit"] };
  }

  const fields = raw as Record<string, unknown>;
  const errors: string[] = [];

  const repository = typeof fields.repository === "string"
    ? fields.repository.trim().replace(/\/+$/, "")
    : "";
  if (repository.length > MAX_URL_LENGTH || !REPOSITORY.test(repository) || hasDotSegment(repository)) {
    errors.push("bundle.repository: expected an https repository URL without credentials");
  }

  const commit = typeof fields.commit === "string" ? fields.commit.trim().toLowerCase() : "";
  if (!COMMIT.test(commit)) {
    errors.push("bundle.commit: expected a full commit hash (40 or 64 hexadecimal characters), not a branch, tag or short hash");
  }

  let path: string | undefined;
  if (fields.path !== undefined && fields.path !== null) {
    path = typeof fields.path === "string" ? fields.path.trim().replace(/\/+$/, "") : "";
    if (path.length > MAX_PATH_LENGTH || !BUNDLE_PATH.test(path) || hasDotSegment(path)) {
      errors.push("bundle.path: expected a directory relative to the repository root");
    }
  }

  let license: string | undefined;
  if (fields.license !== undefined && fields.license !== null) {
    license = typeof fields.license === "string" ? fields.license.replace(/\s+/g, " ").trim() : "";
    if (license.length === 0 || license.length > MAX_LICENSE_LENGTH) {
      errors.push(`bundle.license: expected text of at most ${MAX_LICENSE_LENGTH} characters`);
    }
  }

  if (errors.length > 0) return { bundle: null, errors };
  return {
    bundle: { repository, commit, ...(path ? { path } : {}), ...(license ? { license } : {}) },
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

function bundleUrl({ repository, commit, path }: SkillBundle): string {
  const base = repository.replace(/\.git$/, "");
  const suffix = path ? `/${path}` : "";
  const host = new URL(base).hostname;
  if (host === "github.com") return `${base}/tree/${commit}${suffix}`;
  if (host === "gitlab.com") return `${base}/-/tree/${commit}${suffix}`;
  return base;
}

/**
 * A bundle with its link and fetch commands worked out.
 *
 * The clone downloads no file contents, and the checkout then downloads only the
 * ones under `path`, so one skill from a large library stays small. Cloning
 * rather than fetching the hash directly also means the commit has to be on one
 * of the repository's own branches or tags: GitHub will serve a commit from
 * anyone's fork through the parent repository's URL.
 */
export function resolveSkillBundle(bundle: SkillBundle): ResolvedSkillBundle {
  const name = bundle.repository.replace(/\.git$/, "").split("/").pop() as string;
  const target = `${name}-${bundle.commit.slice(0, 12)}`;
  return {
    ...bundle,
    url: bundleUrl(bundle),
    fetch: [
      `git clone --filter=blob:none --no-checkout ${bundle.repository} ${target}`,
      `git -C ${target} checkout ${bundle.commit} -- ${bundle.path ?? "."}`,
    ],
    directory: bundle.path ? `${target}/${bundle.path}` : target,
  };
}

/** The bundle of a skill as markdown, or an empty string when it has none. */
export function skillBundleMarkdown(
  content: string | null | undefined,
  options: { headingLevel?: number } = {},
): string {
  const { bundle } = readSkillBundle(content);
  if (!bundle) return "";
  const resolved = resolveSkillBundle(bundle);
  const level = Math.min(Math.max(options.headingLevel ?? 3, 1), 6);
  return [
    `${"#".repeat(level)} Code bundle`,
    "",
    `This skill's code is not stored in the playbook. It is pinned to commit [\`${resolved.commit.slice(0, 12)}\`](${resolved.url})`
      + `${resolved.license ? ` (${resolved.license})` : ""}. Review it before running it.`,
    "",
    "```bash",
    ...resolved.fetch,
    "```",
    "",
    `Relative links in the skill start from \`${resolved.directory}/\`.`,
  ].join("\n");
}
