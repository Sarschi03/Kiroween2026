# ECHO implementation tasks

[P0] proves navigation and scanning. [P1] proves that greater visibility creates danger. [P2] makes a complete escape loop. [P3] adds optional inputs and release polish. Ownership and handoff rules live in the [collaboration plan](../../../docs/collaboration-plan.md).

- [x] 1. [P0] Codex — Scaffold the project and establish requirements, architecture, risks, Kiro steering, hooks, agents and shared conventions.
  - Validate repo layout, lockfile and strict compiler configuration.
  - _Requirements: 6.1, 6.4_
- [x] 2. [P0] Codex — Build the tile-based room, corridor, player input and collision.
  - Verify open passage, right turn, diagonal normalization and collisions.
  - _Requirements: 1.2, 1.3, 6.2_
- [x] 3. [P0] Codex — Add shared sound events, point returns, geometry occlusion and procedural sonar.
  - Check bounds, monotonicity, timing and blocked rays.
  - _Requirements: 2.1, 2.2, 2.3, 2.4_
- [x] 4. [P0] Codex — Connect the title, tutorial prompt, HUD, pause, settings and restart.
  - Verify keyboard-only play with microphone permission denied.
  - _Requirements: 1.1, 1.4, 2.5, 6.3_
- [x] 5. [P0] Codex — Run production build, unit/property tests and Playwright and log results.
  - _Requirements: 6.3, 6.4_
- [x] 5.1. [P0] Codex — Extend the playable scan route through a forest and adopt the reference scan palette.
  - Verify both trail branches reach the clearing, exterior scans use multiple colors and the facility doorway works both ways.
  - _Requirements: 1.3, 2.2, 2.5_
- [x] 5.2. [P0] Codex — Refine the scan with seeded surface sampling and shader-driven acoustic returns.
  - Verify reproducibility, irregular neighboring points, normalized surface normals and the browser reveal and fade.
  - _Requirements: 2.1, 2.2, 2.3, 6.2_
- [x] 5.3. [P0] Codex — Add distinct Brute, Crawler and Stalker point-cloud prototypes.
  - Verify the procedural silhouettes and render red signatures before any pulse. Behavior and hearing remain in the Kiro tasks.
  - _Requirements: 3.5_
- [x] 5.4. [P0] Codex — Add two spider packs and four new creature silhouettes.
  - Verify pack sizes and placements, seed reproducibility and the facility pack in the browser. Group movement and combat follow in the behavior tasks.
  - _Requirements: 3.5_
- [x] 5.5. [P0] Codex — Add one-at-a-time walking encounters with difficulty tiers and collision-aware pursuit.
  - _Requirements: 3.6_
- [x] 5.6. [P0] Codex — Start encounters behind the camera, animate a lurching pursuit and enable mouse look on entry.
  - _Requirements: 1.2, 3.6_
- [x] 6. [P1] Kiro and Codex — Route unified events and add displacement-based footsteps.
  - Keep the existing SoundEvent contract and verify travel-based footsteps, sprint and crouch profiles, plus machinery timing.
  - _Requirements: 3.1, 3.2_
- [x] 6.1. [P1] Codex — Add a bright spherical crest, restrained overlap glow and visual signatures for the shared sound sources.
  - _Requirements: 2.2, 2.3, 3.1, 3.4_
- [x] 7. [P1] Codex — Implement deterministic grid navigation, event-driven hearing and the creature state machine.
  - Branch `kiro/07-creature`. Own `src/creatures/` and creature tests. Build against the agreed event contract. Include properties for out-of-range hearing and replay determinism.
  - _Requirements: 3.2, 3.3, 6.3_
- [x] 8. [P1] Kiro and Codex — Add machinery distraction, pulse-revealed creatures and noise/awareness feedback.
  - Branch `kiro/08-threat-feedback`. Verify the creature can hear a distraction and that points remain occluded.
  - _Requirements: 3.1, 3.3, 3.4_
- [x] 8.1. [P1] Codex — Distribute territorial patrols, create a calm opening and admit one investigation at a time.
  - _Requirements: 3.5, 3.6, 3.7_
- [ ] 9. [P1] Kiro QA with Codex integration — Verify hooks and validate the scan-versus-risk loop.
  - Confirm steering, custom profiles and hooks load in a working Kiro session. Record actual activity. Test that quiet movement, cover and distractions can break pursuit. Gate facility expansion on a playtest where louder pulses visibly increase danger.
  - _Requirements: 3.2, 3.3, 6.4_
- [ ] 10. [P2] Kiro engine — Author the research facility, three cells, emergency power and exit interactions.
  - Test unique collection, locked exit until power is restored, and reachable objectives. Time first-time playthroughs.
  - _Requirements: 4.1, 4.2, 4.3, 6.3_
- [ ] 11. [P2] Kiro art/audio — Add game over, victory, objective feedback and positional audio buses.
  - _Requirements: 4.4, 5.3_
- [ ] 12. [P3] Codex — Implement microphone consent, calibration and track lifecycle.
  - Cover unsupported browsers, denial after opt-in, sustained noise and late-result cleanup.
  - _Requirements: 5.1, 5.2, 6.3_
- [ ] 13. [P3] Kiro QA with Codex performance support — Verify resource cleanup, graphics presets and desktop performance.
  - _Requirements: 6.2, 6.4_

- [x] 8.2. [P1] Codex � Add seeded roaming patrol posts and varied run starting positions. Requirements 3.8. Verified continuous collision-safe movement and replay determinism.

- [x] 14. [P2] Codex � Carry a point-cloud Kiro logo to the forest extraction dock, periodically broadcasting shared sound events. Include reach/occlusion checks, mission guidance, victory and restart. Requirements 7.1�7.3.

- [x] 14.1. Codex � Randomize carried Kiro broadcasts between 4 and 9 simulation seconds, preserve the first five-second warning and pause behavior, and drive the logo flash from the actual emission timestamp. Requirement 7.3.

- [x] 15. Codex - Complete the two-way facility and forest escape, health, threat pacing, sparse voice waves or held reveal, and the neutral objective HUD. Requirements 8.1 to 8.4.

- [x] 16. Codex - Animate and time contact attacks, blend creature gaits through turns, expose live microphone input and refine pause, ending and HUD typography. Requirements 8.5 to 8.7.

- [x] 17. Codex - Expand the indoor route, animate laboratory equipment, improve close-range attacks and mark the Core socket. Requirement 8.8.

- [x] 18. Codex - Retune strike distance and visibility, separate the five-hunter roster and distinguish locomotion by species. Requirement 8.9.

- [x] 19. Codex - Show five hearts, allow proximity strikes independently of sound detection, and align creature routing with collision. Requirements 8.1, 8.3 and 8.5.

- [x] 20. Codex - Offer the microphone choice before play and hide the noise meter when microphone input is off. Requirement 8.10.
