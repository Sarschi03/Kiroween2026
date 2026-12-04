# Building HEARD with Kiro

| Kiro profile | Scope |
| --- | --- |
| `echo-engine` | Simulation, world layout, creature navigation and objectives |
| `echo-art-audio` | Scan rendering, positional audio and feedback |
| `echo-qa` | Acceptance review, invariants, browser regression tests and development log |

The profiles inherit the model selected in the Kiro session. Use the [implementation checklist](../.kiro/specs/echoland/tasks.md) to track milestones. Keep one writer per integration point and preserve the shared sound-event contract before parallel feature work. Record test evidence and open issues by task ID.

## Kiro handoff

Open this project root in the Kiro IDE. Locate the **echoland** spec in the Kiro panel. Review the requirements and design and use the task checklist as the execution entry point. When requirements change, update the design and use the spec's Sync Files flow to align tasks. Keep the checked-in checklist and its task IDs when reconciling changes. See [Kiro spec workflow](https://kiro.dev/docs/specs/best-practices/).

The three project agent profiles are under `.kiro/agents/` and inherit shared steering and AGENTS.md. Select the profile corresponding to the assignment in the agent picker. Hooks target the current standalone v1 format and cover gameplay edits, invariant runs after spec tasks, lifecycle review and development log upkeep. When Kiro is working, verify these files load and record the actual trigger and result in the log. See [Kiro hook format](https://kiro.dev/docs/hooks/).
