---
inclusion: always
---

# Repository structure

Use src/engine for runtime coordination, src/player for movement and collision, src/rendering for Three.js and shaders, src/audio for normalized sound and audio I/O, src/creatures for deterministic AI, and src/world for level data and interactions. Put presentation in src/ui and discrete state in src/store. Shared behavioral specs are in .kiro/specs/echoland/. Put Vitest in tests/unit and Playwright in tests/e2e.

Read AGENTS.md and the collaboration plan before claiming a task. Maintain the development log with tested outcomes, measured timings and any Kiro activity you observed.
