---
title: "Skills Come From Libraries. A Robot Needs a Home."
description: Unitree and OpenSauce are building shared libraries of robot skills. AgentPlaybooks stores the physical agent itself, and those libraries are where some of its skills come from.
date: 2026-12-31
author: Mate Benyovszky
---

# Skills Come From Libraries. A Robot Needs a Home.

AgentPlaybooks is not a robot skill store. It is where a physical agent is kept:
who it is, what rules it follows, what it has learned in your building, what it
may open, and which skills it uses. Some of those skills will be its own. Many
will come from shared libraries.

Those libraries now exist. In October, Unitree published
[RobotSkills](https://github.com/unitreerobotics/unitree_robotskills), which
holds 16 skills for its own robots. In December, the
[OpenSauce](https://arxiv.org/abs/2612.17072) paper introduced a platform for
sharing robot skills, and showed that a coding agent can adapt a skill from one
robot to another without new training.

We think this is good news, and we do not want to build a third library.

## A skill is something an agent uses

Picture two identical arms, in two workshops, running the same published skill
for sorting markers. The skill is the same. Almost everything else differs: the
camera calibration, the desk, the people nearby, the doors and services each arm
may use, and what went wrong last Tuesday.

None of that belongs in the shared skill. It belongs to the agent. If it is
scattered over a laptop, a chat history and somebody's memory, it is lost when
the laptop, the model or the person changes.

A playbook keeps it in one place:

```text
Playbook: the arm in workshop B
├── persona and rules    how it behaves, when it must not move
├── skills
│   ├── marker sorting   from Unitree's library, pinned to one version
│   └── site setup       your own
├── memory               calibration notes, past runs, what failed and where
├── credentials          used on its behalf, kept out of its hands
├── connections          the tools and services it can call
└── history              who changed what, and which credential was used
```

## Who keeps what

| What a physical agent needs | Shared skill library | The agent's playbook |
| --- | --- | --- |
| How to do a task | The published skill and its code | Which skills this agent uses, and at which version |
| Proof that a skill works | Demo videos (Unitree), measured transfer and reproduction records (OpenSauce) | What happened when this robot tried it here |
| Fit to a robot | One robot per skill (Unitree), adaptation to a new one (OpenSauce) | The adapted version you settled on |
| Calibration | A starting point | Notes for this robot at this site |
| Memory | Inside a single skill, where there is any | Shared by all its skills, searchable by place, task and time |
| Rules and persona | Safety limits for the task | Standing rules across every task |
| Credentials | Left to your local setup, or not described | An encrypted vault; the server can make the call without showing the value |
| Accountability | Run logs in some skills | A tamper-evident log of credential use, tool calls and changes |

The library column is based on Unitree's repository and the OpenSauce paper as we
read them on 31 December 2026. Unitree's navigation skill, for example, already
keeps a good local map of places. A playbook is for what the agent's other skills
should know too.

## Bringing in a library skill

A skill in a playbook can name the Git repository its code lives in, down to the
exact commit:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r17a-marker-sort
  license: Apache-2.0
```

The instructions sit in the playbook, and the code stays with the people who
maintain it. The commit is fixed because this code can move an arm: what you
reviewed should be what runs.

There are three ways to bring in a skill's code:

- **From Git**, at a fixed commit, as above.
- **From a public download**, as a ZIP or tar.gz file with its SHA-256, for skills
  that are shared as packages.
- **From your own server.** If you [self-host](/docs/self-hosting) AgentPlaybooks,
  you can store the whole package there.

We set no limit on the number of files, their size or the folder depth in any of the
three. That matters, because robot skills are large: the biggest one in Unitree's
library has more than 500 files. We checked all 16 by Git reference, and stored and
retrieved all 16 on a self-hosted test build. The files came back identical. On the
hosted service, the code is always referenced and never stored by us.

This is the part we want to be: the platform underneath, where skills from any
library can meet the agent that uses them. We have not tried a package from OpenSauce
yet.

AgentPlaybooks does not run or review the code. Whoever runs the skill downloads it,
and should read it first. Our
[R1-7a starter](https://github.com/matebenyovszky/agentplaybooks/tree/main/examples/unitree-r17a-marker-sort)
is a complete example, with Unitree's skill, a site setup skill of our own, and
rules for when the arm must stay still.

## Why the agent should outlive its parts

**The model will change.** Unitree already lists three different models for its
marker-sorting skill. The agent's memory, rules and permissions should survive
the switch.

**The skills will change.** A better one will be published. You should be able to
swap it in without losing what you know about your own site.

**The hardware will change.** Calibration will have to be redone, but the
building, the people and the lessons are still the same.

**Someone will ask what happened.** The [audit trail](/docs/audit-logs) shows
which credential was used and who changed the setup. It does not record motion,
which still belongs in the robot's own logs.

## What we cannot do yet

- **Show a robot doing a real job from a playbook.** We have not run one end to
  end, in simulation or on hardware. The starter has been checked for loading and
  structure only.
- **Move or stop a robot.** A playbook can declare that physical actions need
  approval and that an emergency stop is required. Nothing in it enforces that on
  the machine. The robot's controller and a person beside it still do.
- **Tell you which skill fits which robot.** There is no robot profile in the
  playbook yet, so nothing warns you that a skill was written for another arm.
- **Adapt a skill to a different robot.** That is what OpenSauce works on.

## Where this goes

Robots have been part of our plan since the first week of this project in January
2026. In October we added
[skills a robot can watch](/blog/skills-a-robot-can-watch). With shared libraries
arriving, the part we care about most becomes clearer: skills can be common
property, but each physical agent needs a place of its own.

If you run a robot, in a lab or at home, and want to give it one,
[open an issue](https://github.com/matebenyovszky/agentplaybooks/issues). The
first real run will teach us more than another table.

*AgentPlaybooks is not affiliated with Unitree or OpenSauce.*
