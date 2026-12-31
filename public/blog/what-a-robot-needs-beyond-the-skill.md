---
title: "What a Robot Needs Beyond the Skill"
description: Unitree publishes robot skills and OpenSauce shows they can move between robots. Here is what each one covers, what a playbook adds around them, and what we cannot do yet.
date: 2026-12-31
author: Mate Benyovszky
---

# What a Robot Needs Beyond the Skill

Two things have happened in robotics this autumn and winter that we had been
waiting for.

In October, Unitree published
[RobotSkills](https://github.com/unitreerobotics/unitree_robotskills), an
official library for its own robots that now holds 16 skills. Each one is a
`SKILL.md` and its code, in the same open [Agent Skills](https://agentskills.io/)
format that AgentPlaybooks stores.

In December, a paper called [OpenSauce](https://arxiv.org/abs/2612.17072) showed
that a task worked out on one robot can be written down as a skill and adapted to
another robot by a coding agent, with no new training.

So robot skills now have a shared format, a manufacturer behind them, and
measured evidence that they transfer. That leaves a practical question: once you
have the skill, what else does the robot in your building need?

## What each project is for

**Unitree RobotSkills makes a specific robot do a specific task.** The skills
come with the code that moves the arm, the checks between steps, and the limits.
Unitree says they were tested on real robots. We have nothing like that code.

**OpenSauce moves a skill from one robot to another.** It separates the task from
the description of the machine, which it calls an environment MCP, and links each
skill release to reproduction records from people who tried it. In the paper,
mean success in transfer between two real robots rose from 30.0% without a skill
to 94.4% with one. We have no comparable measurements.

**AgentPlaybooks keeps everything around the skill.** That means what this robot
learned at this site, which credentials it may use, who changed what, and the
same setup for whichever agent runs the job next.

## Side by side

This table reflects Unitree's repository and the OpenSauce paper as we read them
on 31 December 2026. "Not described" means we did not find it there, not that it
cannot exist.

| What you need | Unitree RobotSkills | OpenSauce | AgentPlaybooks today |
| --- | --- | --- | --- |
| Code that moves a robot | Yes, for R1-D, R1-7a and G1-D | Reference code, adapted to your robot by an agent | No |
| Evidence on real hardware | Demo videos, stated real-robot testing | Measured transfer, plus reproduction records | None yet |
| Moving a skill to another robot | Skills are written per robot | Yes, this is its main purpose | No |
| Recordings of the task | Demo videos for people | Optional demo videos on the skill card | Ordered, timestamped recordings inside the skill, including LeRobot datasets and examples of what not to do |
| Memory between runs | Per skill: navigation keeps a local map of places and landmarks, others keep run records | Reproduction records per skill release; no robot memory described | Shared across skills and agents, searchable by place, task and time, with version history |
| Credentials | Kept in the local environment, out of Git | Not described | Encrypted vault; the server can make the call so the agent never sees the value |
| Record of who did what | Run logs in some skills | Contributions attributed to their author | Hash-chained log of vault use, connected-tool calls, and configuration, memory and canvas changes |
| Versions | A version number per skill, plus Git | Versioned releases with a checksum | Skill history with rollback; earlier memory versions kept |
| Stopping the robot safely | Limits in the skill code, a safety guide, a hardware stop beside you | Operating limits described per robot; supervised trials | Declared policy only, nothing enforced on the robot |

## What the extra layer changes

**Calibration belongs to a site, not to a skill.** Unitree's own
[conventions](https://github.com/unitreerobotics/unitree_robotskills/blob/main/docs/skill-conventions.md)
say that shipped calibration is only a starting point and must be redone for
every new robot or site. A playbook can hold those notes as
[memory](/docs/memory), with the place, task and outcome attached, so the next
agent can ask what happened here last time. The skill stays the same as the
published one.

**What one skill learns can help the next.** Unitree's navigation skill already
has a good local memory of places. It belongs to that skill and that machine. If
the marker-sorting skill, a different model, or a second robot should know the
same thing, it needs somewhere shared to look.

**A robot should not carry the keys to the building.** Lift, door and fleet
services need credentials. With [the vault](/docs/security), the robot asks for
the call and the server adds the token. If the robot is lost, the token was never
on it.

**Afterwards, someone will ask what happened.** The [audit trail](/docs/audit-logs)
shows which credential was used, which connected tool was called, and who changed
the setup. It does not record motion. That still belongs in the robot's own run
logs.

**The agent will change.** Unitree lists different models for different skills,
sometimes three for the same one. The persona, rules, memory and permissions
should survive that switch, and keeping them portable is the reason
AgentPlaybooks exists.

## What we cannot do yet

- **Hold a full Unitree skill.** We accept up to 25 attached files per skill, at
  256 KB each. Fifteen of the 16 Unitree skills have more files than that. The
  `SKILL.md` fits; the code around it does not.
- **Show a robot doing a real job from a playbook.** We have not run one end to
  end, in simulation or on hardware.
- **Enforce safety at run time.** A playbook manifest can say that physical
  actions need approval and that an emergency stop is required. `apb doctor`
  can flag a ROS 2 project that allows physical actions without declaring that
  stop. Both are checks on paper. The robot's controller and a person beside it
  still have to do the stopping.
- **Match skills to robots.** There is no robot profile in the manifest yet, so
  nothing warns you that a skill was written for a different arm.

## Using them together

These projects fit together better than they compete. Take the skill from
Unitree. Use OpenSauce's approach when your robot is a different one. Keep the
site notes, credentials, permissions and history in a playbook.

Robots have been part of our plan since the first week of this project in January
2026, and in October we added
[skills a robot can watch](/blog/skills-a-robot-can-watch). It is good to see the
skills themselves arrive from people who build the machines.

If you run a robot, in a lab or at home, and want to try this,
[open an issue](https://github.com/matebenyovszky/agentplaybooks/issues). The
first real run will teach us more than another table.

*AgentPlaybooks is not affiliated with Unitree or OpenSauce.*
