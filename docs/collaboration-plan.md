# Building ECHO with Codex and Kiro

## Owners and model choices

| Agent | Owns | Model |
| --- | --- | --- |
| Codex | Initial slice, fixed-step engine, sound event integration and later microphone lifecycle | GPT-6.2 Sol for coding and tests. Consider GPT-6.2 Astra for a difficult rendering or browser lifecycle problem if available in the Codex session. |
| Kiro `echo-engine` | Creature waypoint graph, hearing, finite-state logic and later level objectives | Kiro Auto as the default. Choose Claude Sonnet 5.5 for scoped implementation if the account exposes it. |
| Kiro `echo-art-audio` | Threat feedback, environmental emitter integration, spatial mix and presentation | Auto or Sonnet 5.5 for scoped work. |
| Kiro `echo-qa` | Acceptance review, property coverage, browser regressions and log upkeep | Auto or Sonnet 5.5 for review and debugging. Reserve Claude Opus 5.5 for a difficult cross-module review when available. |

Select Kiro's model in the active session. The project profiles inherit it, avoiding startup dependence on a paid, region-limited or disabled model. See [Kiro model selection](https://kiro.dev/docs/models/) and [custom agents](https://kiro.dev/docs/custom-agents/).

## Sequence and boundaries

1. **Now** — Codex owns tasks 1–5.5. Deliver the repository, spec and playable slice while Kiro is unavailable.
2. **Integrated** — Kiro (Claude Sonnet 4.5) implemented the movement and machinery emitters in task 6. Codex integrated the renderer and control panel in task 6.1 using the existing SoundEvent contract. Kiro owns `src/creatures/` and creature unit tests. Use a stable base and keep engine integration with Codex.
3. **After both merge** — Kiro owns machinery, tying creature rendering to scan events and HUD noise feedback in task 8. Codex reviews the event and renderer handoff. Kiro QA owns task 9 and confirms real Kiro feature use.
4. **After playtest approval** — Build the escape loop, then optional microphone input and release checks. Follow the owners and priorities in [tasks.md](../.kiro/specs/echoland/tasks.md).

Identify the spec task in each branch. Use separate Git branches and worktrees if Codex and Kiro work at the same time. Each integration point has one writer at a time. Include acceptance results and open issues in the handoff. Keep Kiro-assigned work queued if its client is unavailable.

## Kiro handoff

Open this project root in the Kiro IDE. Locate the **echoland** spec in the Kiro panel. Review the requirements and design and use the task checklist as the execution entry point. When requirements change, update the design and use the spec's Sync Files flow to align tasks. Keep the checked-in checklist and its task IDs when reconciling changes. See [Kiro spec workflow](https://kiro.dev/docs/specs/best-practices/).

The three project agent profiles are under `.kiro/agents/` and inherit shared steering and AGENTS.md. Select the profile corresponding to the assignment in the agent picker. Hooks target the current standalone v1 format and cover gameplay edits, invariant runs after spec tasks, lifecycle review and development log upkeep. When Kiro is working, verify these files load and record the actual trigger and result in the log. See [Kiro hook format](https://kiro.dev/docs/hooks/).
