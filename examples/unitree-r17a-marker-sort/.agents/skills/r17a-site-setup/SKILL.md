---
name: r17a-site-setup
description: Check that an R1-7a arm, its calibration and its emergency stop are ready at this site, and keep the site calibration in playbook memory. Use before any r17a-marker-sort step that moves the arm, and whenever the desk, base, camera or gripper changed.
license: MIT
---

# R1-7a site setup

A skill describes the task. This one records what is true of one robot on one desk, so another agent or another day starts from it.

## The record

Keep one memory entry per robot and site, under the key `site/<site>/r17a-calibration`, shaped like [the template](templates/site-calibration.json).

- `calib` holds the full contents of `src/calib.json` after a successful calibration. A new machine restores the file from here.
- `status` is `not_calibrated`, `verified` or `stale`.
- Never fill a field from the upstream example or from memory of another site. Unknown stays `null`.

## Before any motion

1. Read the record. If there is none, create it from the template.
2. Compare `bundle_commit` with the commit in the `r17a-marker-sort` frontmatter. If they differ, set `status` to `stale`.
3. Ask the person whether the desk, robot base, camera, gripper mount or camera resolution changed since `memory_at`. If yes, set `status` to `stale`.
4. If `status` is not `verified`, calibrate as the bundle's `README.md` describes ("Camera calibration"). Calibration also moves the arm, so steps 6 and 7 come first.
5. Run `calibration.check` on frames that were not used for the calibration. Set `verified` only when the worst pixel-to-desk error is at most 10 mm. Save the measured value and frame names.
6. Ask the person to confirm that a hardware emergency stop or power cut is within their reach and was tested today. Save who tested it and when.
7. Ask the person to confirm that nobody is inside the arm's reach and that nothing fragile is under it.
8. Read `state()`: `armed=true`, `fault=null`, gripper calibrated.

If any step fails or is unanswered, do not move the arm. Say which step it was.

## Stopping

Two different situations need two different actions:

- **Something is wrong with the task** (failed check, unexpected image, tracking error): send no new motion, keep holding, report. Do not call a software stop or disconnect; on this arm it releases torque and the arm drops.
- **A person or equipment is in danger**: the person uses the hardware emergency stop at once. The arm may drop, which is why the space under it stays clear. The agent is never the emergency stop.

After an emergency stop, set `status` to `stale` and start again from step 1.

## After a run

Write a memory entry with `metadata.episode` set to `{ location, task, outcome }`: target count, count confirmed on the look-down image, recoveries and time taken. Save corrections measured at this site, such as a different close command, with the evidence for them.
