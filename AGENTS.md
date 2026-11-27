# ECHO contributor instructions

ECHO is a first-person echolocation horror game for Kiroween 2026. Sound temporarily reveals an abandoned research facility and can give away the player's position. Build and playtest the sound-versus-survival loop before expanding the level.

## Shared sources

Read [requirements](.kiro/specs/echoland/requirements.md), [technical design](.kiro/specs/echoland/design.md) and [implementation tasks](.kiro/specs/echoland/tasks.md) before editing. [The collaboration plan](docs/collaboration-plan.md) defines task owners, boundaries and models. Kiro and Codex use the same task IDs and [development log](docs/kiro-development-log.md).

## Architecture and conventions

- Use strict TypeScript with Vite, Three.js and GLSL, React and Zustand, Web Audio and MediaDevices, Vitest, fast-check and Playwright. Justify any stack change in the spec before making it.
- Keep the simulation in the engine, level and feature modules. Put low-frequency presentation state in Zustand and temporary menu state in React. Use fixed simulation time in gameplay and pass dependencies into testable functions.
- Create normalized sound events in one place. Rendering and AI consume the same ordered events. AI uses explicit perception and deterministic navigation.
- Make browser resources owned and disposable. Pair allocation with teardown and keep microphone analysis local and opt-in.
- Follow existing naming, two-space indentation and explicit domain types. Keep file changes scoped and use a small, independently verifiable branch per task. Leave unrelated code alone.

## Test commands

- `npm ci` installs the checked-in lockfile.
- `npm run dev` starts the local game.
- `npm run build` type-checks and bundles the release build.
- `npm test` runs Vitest and fast-check.
- `npx playwright install chromium` installs the browser. Run `npm run build` followed by `npm run test:e2e`.

## Definition of done

A task has a requirement ID, defined owner and small diff. Verify its acceptance criteria through the normal entry point. Run relevant tests and the build, including Playwright for browser behavior changes. Update checked items and log the commands, results and open risks. Preserve keyboard play and resource cleanup. Record actual agent or hook activity only when observed.
