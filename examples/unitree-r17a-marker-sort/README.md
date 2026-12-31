# Unitree R1-7a marker sorting

A playbook around one skill from Unitree's open
[RobotSkills](https://github.com/unitreerobotics/unitree_robotskills) library.
The skill says how to do the task; the playbook adds what one robot at one site
needs: safety rules, a calibration record, and an exact code version.

**Not tested on a robot.** Loading, fetching the pinned code and the playbook's
structure were checked. No arm was moved. This is an independent example, not
made or endorsed by Unitree.

## What it contains

- `AGENTS.md` — standing rules, including when the arm must not move
- `.agents/persona.md` — the operator persona
- `.agents/skills/r17a-marker-sort/` — Unitree's `SKILL.md`, with a `bundle:` block that pins its 28 files to one commit
- `.agents/skills/r17a-site-setup/` — pre-motion checks and the calibration record's template

The code itself stays in Unitree's repository. See
[Large code bundles](https://agentplaybooks.ai/docs/skills) for the `bundle:` block.

## Try it without a robot

```bash
npx @agentplaybooks/cli@latest doctor examples/unitree-r17a-marker-sort
npx @agentplaybooks/cli@latest sync examples/unitree-r17a-marker-sort --target=claude --apply
```

Then fetch the pinned code (about 1 MB, instead of the full 300 MB library):

```bash
[ -d unitree_robotskills-30087851a2ef ] || git clone --filter=blob:none --no-checkout https://github.com/unitreerobotics/unitree_robotskills unitree_robotskills-30087851a2ef
git -C unitree_robotskills-30087851a2ef checkout 30087851a2ef1548a9488719763083a18cd6e7c0 -- skills/r17a-marker-sort
```

## Use it with a robot

You need an R1-7a with a Dex1-1 gripper and wrist camera, your own joint control
wired into the bundle's `src/robot/`, the R1-7a URDF from Unitree's
[r1-7a_sdk](https://github.com/unitreerobotics/r1-7a_sdk), and a hardware
emergency stop. Connect the agent to a private hosted copy of this playbook so
the calibration record lives in its memory, then start with `r17a-site-setup`.

## License

MIT — see the [repository license](../../LICENSE) — except
`.agents/skills/r17a-marker-sort/`, which is Unitree's work under
[Apache-2.0](.agents/skills/r17a-marker-sort/LICENSE.txt).
