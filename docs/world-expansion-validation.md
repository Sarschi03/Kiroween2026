# World expansion and ambient audio validation

2026-12-02 — implementation handoff for requirements 1.3, 2.2–2.3, 3.1, 5.3 and 6.2–6.4.

## Implementation

- Expanded the facility from 23 to 73 unique two-meter tiles: west laboratories,
  a machinery hall, northern research rooms, eastern service rooms and connecting
  passages. The original spawn and corridor remain traversable.
- Three exterior entrances at `(7, -18)`, `(7, -10)` and `(7, -4)` share authored
  frames and boundary openings. Two additional trails connect them to the forest
  loop; tree placement respects these clearances.
- `MovingObjects` owns one cycling service slider, two sound-operated gates and
  a drawbridge. Gates/slider respond above 0.6 within five meters; the bridge
  responds above 0.75. An eight-second hold and occupied-opening protection
  prevent the player from being trapped by closure.
- Closed passages register in the existing mutable `walls` array. The blocker
  is removed once motion has cleared the opening. Current geometry AABBs register
  separately in `occluders`; actual transformed meshes write depth, avoiding
  rebuilding the static `depthBlocks` instancing.
- A separate small cloud samples local machinery surfaces once. Shared position
  and normal buffers follow their transforms each simulation step, using the
  existing echo shaders and pulse styles. Active moving return visibility is
  refreshed at most every 150 ms. Machinery motion publishes normalized events
  through the engine's existing rendering/hearing path.
- One local CC0 recording, Rafael Krux's *Horror Suspense*, supplies muffled and
  exposed timbral layers. Threat proximity crossfades them through the ambience
  bus with a maximum 1.3x gain boost. Master/ambience controls, gesture activation,
  gentle fades, pause/resume and teardown are preserved. Failed fetch/decode
  leaves procedural sonar, drones, heartbeat and scrape available.
- Source URLs, CC0 dedication and download checksum are in `public/audio/LICENSE.txt`.

## Observed verification

- `npm run build`: passed (TypeScript and Vite); Vite reports a bundle-size advisory.
- Scoped world/audio, collision and forest tests: 11 passed.
- `npx playwright test tests/e2e/world-audio.spec.ts`: passed, including music
  loading, a manual pulse, the first slider cycle and pause; no browser errors.
- Initial full browser suite: stopped after two matching timeouts at the obsolete
  "Enter the facility" selector; the current menu button is "Enter". Existing
  menu/browser tests are owned by the parent agent.
- `npm test`: final run passed all 55 tests across 10 files, after the parent
  corrected its creature test contracts and moved the blocked wraith placement.

## Integration follow-up outside this scope

Creature navigation currently caches clearance from initial walls and bounds its
grid at x = -5. The west wing reaches x = -11. Its owner should widen the grid and
refresh clearance/links for moving blockers. Actual player/creature movement
collision already reads the shared live wall array.

The dev server on port 6001 was never restarted or stopped by this work. A final
local listener query found no listener on port 6001; no restart was attempted.
No commits or subagents were made.

## Files changed by this implementation

- `src/world/Level.ts`
- `src/world/Forest.ts`
- `src/world/MovingObjects.ts` (new)
- `src/audio/AudioEngine.ts`
- `src/engine/GameEngine.ts` (mechanics/audio wiring only)
- `src/rendering/EchoRenderer.ts` (addWorldObject/removeWorldObject methods only)
- `public/audio/horror-suspense.mp3` and `public/audio/LICENSE.txt` (new)
- `tests/unit/moving-world.test.ts` (new)
- `tests/unit/audio-ambience.test.ts` (new)
- `tests/e2e/world-audio.spec.ts` (new)
- This validation/handoff log (new)
