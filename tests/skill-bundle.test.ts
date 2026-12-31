import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatAsMarkdown, type PlaybookWithExports } from "@/app/api/_shared/formatters";
import { validateAgentSkillDescription, validateAgentSkillName } from "@/lib/agent-skills";
import { validateAttachment } from "@/lib/attachment-validator";
import { bundleError, parseSkillBundle, readSkillBundle, resolveSkillBundle } from "@/lib/skill-bundle";

const COMMIT = "30087851a2ef1548a9488719763083a18cd6e7c0";
const REPOSITORY = "https://github.com/unitreerobotics/unitree_robotskills";
const valid = { repository: REPOSITORY, commit: COMMIT, path: "skills/r17a-marker-sort", license: "Apache-2.0" };

describe("bundle frontmatter", () => {
  it("resolves to a pinned link and commands that fetch only the skill", () => {
    const { bundle, errors } = parseSkillBundle(valid);
    expect(errors).toEqual([]);
    expect(resolveSkillBundle(bundle!)).toEqual({
      ...valid,
      url: `${REPOSITORY}/tree/${COMMIT}/skills/r17a-marker-sort`,
      fetch: [
        `git clone --filter=blob:none --no-checkout ${REPOSITORY} unitree_robotskills-30087851a2ef`,
        `git -C unitree_robotskills-30087851a2ef checkout ${COMMIT} -- skills/r17a-marker-sort`,
      ],
      directory: "unitree_robotskills-30087851a2ef/skills/r17a-marker-sort",
    });
  });

  it("takes the whole repository when no path is given", () => {
    const { bundle } = parseSkillBundle({ repository: "https://git.example.org/team/arm.git", commit: COMMIT });
    const resolved = resolveSkillBundle(bundle!);
    expect(resolved.url).toBe("https://git.example.org/team/arm");
    expect(resolved.directory).toBe("arm-30087851a2ef");
    expect(resolved.fetch[1]).toMatch(/ -- \.$/);
  });

  it.each(["main", "v1.0.0", "3008785", undefined, 30087851])("rejects the unpinned commit %s", (commit) => {
    expect(parseSkillBundle({ ...valid, commit }).errors.join()).toContain("bundle.commit");
  });

  it.each([
    "http://github.com/a/b", "git@github.com:a/b.git", "https://user:token@github.com/a/b",
    "https://github.com/a/b;reboot", "https://github.com/a/$(id)", "https://github.com/a/../b",
    "https://github.com", "https://github.com/a/b --upload-pack=x",
  ])("rejects the repository %s", (repository) => {
    expect(parseSkillBundle({ ...valid, repository }).errors.join()).toContain("bundle.repository");
  });

  it.each(["../other", "/etc", "a/../../b", "-rf", "a b", "a;b", "a`id`", ""])("rejects the path %j", (value) => {
    expect(parseSkillBundle({ ...valid, path: value }).errors.join()).toContain("bundle.path");
  });

  it("leaves a skill without a bundle alone", () => {
    expect(bundleError("---\nname: a\ndescription: b\n---\n\n# A\n")).toBeNull();
    expect(bundleError("# no frontmatter")).toBeNull();
    expect(bundleError("---\nbundle: main\n---\n")).toContain("Invalid bundle frontmatter");
  });
});

describe("the Unitree R1-7a starter", () => {
  const skillsRoot = path.resolve("examples/unitree-r17a-marker-sort/.agents/skills");
  const read = (skill: string, file = "SKILL.md") => readFileSync(path.join(skillsRoot, skill, file), "utf8");
  const skills = readdirSync(skillsRoot);

  it("fits the hosted limits: every name, description and file is accepted", () => {
    expect(skills.sort()).toEqual(["r17a-marker-sort", "r17a-site-setup"]);
    for (const skill of skills) {
      const content = read(skill);
      expect(validateAgentSkillName(skill)).toBeNull();
      expect(validateAgentSkillDescription(content.match(/^description: (.*)$/m)?.[1])).toBeNull();
      expect(bundleError(content)).toBeNull();
      const files = (readdirSync(path.join(skillsRoot, skill), { recursive: true }) as string[])
        .filter((file) => file !== "SKILL.md" && statSync(path.join(skillsRoot, skill, file)).isFile());
      for (const file of files) expect(validateAttachment(file, read(skill, file)).errors).toEqual([]);
    }
  });

  it("pins the code, and its written commands match the resolved ones", () => {
    const content = read("r17a-marker-sort");
    const { bundle } = readSkillBundle(content);
    const readme = readFileSync("examples/unitree-r17a-marker-sort/README.md", "utf8");
    const resolved = resolveSkillBundle(bundle!);
    for (const command of resolved.fetch) {
      expect(content).toContain(command);
      expect(readme).toContain(command);
    }
    expect(content).toContain(`${resolved.directory}/`);
    expect(JSON.parse(read("r17a-site-setup", "templates/site-calibration.json"))).toMatchObject({
      status: "not_calibrated", bundle_commit: bundle!.commit, calib: null,
    });
  });

  it("shows the fetch commands above the document in the markdown export", () => {
    const md = formatAsMarkdown({
      name: "R1-7a", guid: "r17a", description: null, mcp_servers: [],
      skills: [{ name: "r17a-marker-sort", description: "Sort", content: read("r17a-marker-sort") }],
    } as unknown as PlaybookWithExports);
    expect(md).toContain("#### Code bundle");
    expect(md.indexOf("#### Code bundle")).toBeLessThan(md.indexOf("**Content:**"));
  });
});
