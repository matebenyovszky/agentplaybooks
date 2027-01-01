# R1-7a marker sorting

This project sorts markers with a Unitree R1-7a arm.

- Use `r17a-site-setup` before any motion, and `r17a-marker-sort` for the task itself.
- Fetch the code only at the commit pinned in the `r17a-marker-sort` frontmatter. Moving to a newer commit is a reviewed change to this playbook, followed by a new calibration check.
- Do not move the arm without a person present who has confirmed the emergency stop in this session.
- On an anomaly, hold and report. Never call a software stop or disconnect that releases torque.
- Without a robot connected, only fetch, read and plan. Do not describe a dry run as a successful run.
- Site calibration and run history go to playbook memory. Robot and model credentials go to the vault or the environment, never into a skill, memory or this file.
