import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { formatAsMarkdown, type PlaybookWithExports } from "@/app/api/_shared/formatters";
import { validateAgentSkillDescription, validateAgentSkillName } from "@/lib/agent-skills";
import { validateAttachment } from "@/lib/attachment-validator";
import { bundleError, parseSkillBundle, readSkillBundle, resolveSkillBundle } from "@/lib/skill-bundle";

const COMMIT = "30087851a2ef1548a9488719763083a18cd6e7c0";
const REPOSITORY = "https://github.com/unitreerobotics/unitree_robotskills";
const SHA = "ab".repeat(32);
const valid = { repository: REPOSITORY, commit: COMMIT, path: "skills/r17a-marker-sort", license: "Apache-2.0" };

describe("bundle frontmatter", () => {
  it("resolves to a pinned link and commands that fetch only the skill", () => {
    const { bundle, errors } = parseSkillBundle(valid);
    expect(errors).toEqual([]);
    expect(resolveSkillBundle(bundle!, "arm-guid")).toEqual({
      ...valid,
      url: `${REPOSITORY}/tree/${COMMIT}/skills/r17a-marker-sort`,
      fetch: [
        `[ -d unitree_robotskills-30087851a2ef ] || git clone --filter=blob:none --no-checkout ${REPOSITORY} unitree_robotskills-30087851a2ef`,
        `git -C unitree_robotskills-30087851a2ef checkout ${COMMIT} -- skills/r17a-marker-sort`,
      ],
      directory: "unitree_robotskills-30087851a2ef/skills/r17a-marker-sort",
    });
  });

  it("takes the whole repository when no path is given", () => {
    const { bundle } = parseSkillBundle({ repository: "https://git.example.org/team/arm.git", commit: COMMIT });
    const resolved = resolveSkillBundle(bundle!, "arm-guid");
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
    "https://github.com", "https://git.example.org:99999/a/b", "https://999999999999/a", "https://github.com/a/b --upload-pack=x",
  ])("rejects the repository %s", (repository) => {
    expect(parseSkillBundle({ ...valid, repository }).errors.join()).toContain("bundle.repository");
  });

  it.each(["../other", "/etc", "a/../../b", "-rf", "a b", "a;b", "a`id`", ""])("rejects the path %j", (value) => {
    expect(parseSkillBundle({ ...valid, path: value }).errors.join()).toContain("bundle.path");
  });

  it("fetches the sibling paths a skill links to", () => {
    const { bundle } = parseSkillBundle({ ...valid, include: ["skills/r1d-sandwich", "LICENSE"] });
    expect(resolveSkillBundle(bundle!, "arm-guid").fetch[1])
      .toMatch(/ -- skills\/r17a-marker-sort skills\/r1d-sandwich LICENSE$/);
    for (const include of ["skills/a", ["../a"], ["a;b"], [1], Array(21).fill("a")]) {
      expect(parseSkillBundle({ ...valid, include }).errors.join()).toContain("bundle.include");
    }
  });

  it("downloads an archive URL without credentials and checks its digest before unpacking", () => {
    const { bundle } = parseSkillBundle({ archive: "https://example.org/pour-tea.zip", sha256: SHA, path: "pour-tea" });
    const resolved = resolveSkillBundle(bundle!, "arm-guid");
    expect(resolved.fetch).toEqual([
      "curl -fL -o bundle-abababababab.zip https://example.org/pour-tea.zip",
      `echo "${SHA}  bundle-abababababab.zip" | sha256sum -c - && mkdir -p bundle-abababababab && unzip -q -o bundle-abababababab.zip -d bundle-abababababab`,
    ]);
    expect(resolved.directory).toBe("bundle-abababababab/pour-tea");
  });

  it("downloads an OpenSauce release with the OpenSauce token and no redirects", () => {
    const archive = "https://robot-opensauce.com/api/skills/OS-000104/versions/1.2.0/archive";
    const { bundle, errors } = parseSkillBundle({ archive, sha256: `sha256:${SHA}` });
    expect(errors).toEqual([]);
    const resolved = resolveSkillBundle(bundle!, "arm-guid");
    expect(bundle).toEqual({ archive, sha256: SHA });
    expect(resolved.fetch[0]).toBe(`curl -f -H "Authorization: Bearer $OPENSAUCE_TOKEN" -o bundle-abababababab.zip ${archive}`);
    expect(resolved.fetch[1]).toContain("unzip");
  });

  it.each([
    "https://robot-opensauce.com.example.org/api/skills/OS-000104/versions/1.2.0/archive",
    "https://example.org/robot-opensauce.com/api/skills/OS-000104/versions/1.2.0/archive",
    "https://robot-opensauce.com:8443/api/skills/OS-000104/versions/1.2.0/archive",
    "https://robot-opensauce.com/api/skills/OS-000104/versions/latest/archive",
    "http://robot-opensauce.com/api/skills/OS-000104/versions/1.2.0/archive",
  ])("does not take %s for an OpenSauce release", (archive) => {
    expect(parseSkillBundle({ archive, sha256: SHA }).errors.join()).toContain("bundle.archive");
    const { bundle } = parseSkillBundle({ archive: `${archive.replace("http:", "https:")}.zip`, sha256: SHA });
    expect(resolveSkillBundle(bundle!, "arm-guid").fetch.join()).not.toContain("TOKEN");
  });

  it("downloads a stored archive from the skill's own playbook with the playbook key", () => {
    const { bundle } = parseSkillBundle({ archive: `${SHA}.tar.gz` });
    const resolved = resolveSkillBundle(bundle!, "arm-guid");
    expect(resolved.url).toMatch(new RegExp(`/api/playbooks/arm-guid/bundles/${SHA}\\.tar\\.gz$`));
    expect(resolved.fetch[0]).toContain('-H "Authorization: Bearer $AGENTPLAYBOOKS_API_KEY"');
    expect(resolved.fetch[1]).toContain("tar -xzf");
  });

  it("never sends the key to the hosted site when the instance's own address is unknown", () => {
    const { bundle } = parseSkillBundle({ archive: `${SHA}.zip` });
    for (const configured of [undefined, ""]) {
      vi.stubEnv("NEXT_PUBLIC_APP_URL", configured);
      expect(resolveSkillBundle(bundle!, "arm-guid").url).toBe(`$AGENTPLAYBOOKS_URL/api/playbooks/arm-guid/bundles/${SHA}.zip`);
    }
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://agents.example.org/");
    expect(resolveSkillBundle(bundle!, "arm-guid").url).toBe(`https://agents.example.org/api/playbooks/arm-guid/bundles/${SHA}.zip`);
    vi.unstubAllEnvs();
  });

  it.each([
    [{ archive: "https://example.org/a.zip" }, "bundle.sha256"],
    [{ archive: "http://example.org/a.zip", sha256: SHA }, "bundle.archive"],
    [{ archive: "https://example.org/a.exe", sha256: SHA }, "bundle.archive"],
    [{ archive: "https://example.org/a.zip?x=$(id)", sha256: SHA }, "bundle.archive"],
    [{ archive: `${SHA}.zip`, sha256: "0".repeat(64) }, "bundle.sha256"],
    [{ ...valid, archive: `${SHA}.zip` }, "not both"],
  ])("rejects the archive %j", (raw, message) => {
    expect(parseSkillBundle(raw).errors.join()).toContain(message);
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
    expect(bundle).toMatchObject({ commit: COMMIT });
    const resolved = resolveSkillBundle(bundle!, "arm-guid");
    for (const command of resolved.fetch) {
      expect(content).toContain(command);
      expect(readme).toContain(command);
    }
    expect(content).toContain(`${resolved.directory}/`);
    expect(JSON.parse(read("r17a-site-setup", "templates/site-calibration.json"))).toMatchObject({
      status: "not_calibrated", bundle_commit: COMMIT, calib: null,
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
