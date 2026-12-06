# ECHO development log

## 2026-11-26 · vertical slice

The requirements, technical design and prioritized checklist defined a vertical slice that kept creature AI, full objectives and microphone capture out of production code. Shared steering and AGENTS.md describe the same rules. The three Kiro agent profiles and four native v1 hooks are configured. The hook JSON, a representative path matcher and all agent resource links were checked locally. No Kiro session ran for this milestone. Kiro config discovery, hook execution and agent behavior still need to be checked in a working client.

The room and corridor share procedural geometry with collision and acoustic occlusion. The first browser run verified visibility and keyboard flow, but Chromium rejected the permission descriptor used by the test harness. The test now serves the page with microphone access blocked by Permissions Policy and verifies the browser reports denial and the game makes zero capture requests.

### Verification

| Command | Result |
| --- | --- |
| `npm run build` | Strict type-check and production build passed. Vite flagged the JS bundle at about 767 kB minified and 206 kB gzip. |
| `npm test` | Eight tests passed. Sound bounds, radius monotonicity and expiry checked with fast-check. Tests also exercise wall collision, corridor navigation, blocked sound and timestep bounds. |
| `npm run test:e2e` | Three headless Chromium tests passed. The first inspects rendered pixels before, during and after a pulse. The others verify keyboard controls, pause and restart, and play with microphone permission denied. |

### Outstanding validation

- Headless Chromium used software rendering. Desktop GPU frame timings, relative pointer-lock feel and a listening pass are still open.
- The build reports a bundle-size warning. Measure startup on the eventual release environment before splitting the renderer from the title screen.
- The microphone test verifies the keyboard path with access blocked. Calibration, permission requests and stream cleanup become testable when the optional microphone implementation lands.
- The reserved source modules are empty until their spec tasks start. The project has an all-rights-reserved notice pending a distribution license decision.

### Next milestone

Task 6 adds an ordered sound-event contract and displacement-based footsteps. Task 7 adds deterministic creature hearing and waypoint navigation against that contract. Then add one machinery distraction and confirm players can use sound, cover and quiet movement to evade the creature before expanding the level. See the [collaboration plan](collaboration-plan.md) for the workflow.

## 2026-11-26 · forest and scan palette

Adapted the user's visual reference into cobalt structural returns, green foliage accents and a trail that shifts from warm to cool with pulse distance. Extended the corridor to a forest with a fork, reconnecting trails and a clearing. Forest points are deterministic, and spatial cells restrict pulse sampling. Keeping the ceiling indoors preserves the open canopy outside. An early browser run caught the doorway frame pinching the route at the wall, so the jambs now stay outside the corridor clearance.

The production build, 10 Vitest tests and 4 Playwright tests passed on Windows. Unit tests cover both branches, clearing access, wall-side doorway clearance, the forest boundary and trunk occlusion. The browser test leaves and re-enters the building using keys and verifies blue, warm and green points in the rendered exterior scan. The existing bundle-size warning remains. Desktop GPU frame timings and a hardware playtest are still open. No Kiro session ran for this update.

## 2026-11-26 · organic scan returns

Replaced structured sample positions with seeded, area-weighted face and triangle sampling. A low-frequency density field produces clusters and gaps. Continuous wall faces are joined for sampling, while actual edges receive more points. Trunks and foliage use triangulated procedural surfaces. A small inset offsets box and floor returns from the depth geometry.

The renderer caches the stable cloud, shares its vertex attributes between pulse slots and uploads only selected indices on emission. The shader varies each point's size, glow, color, arrival and fade. Range and surface incidence affect return strength, and direct-path blockers still screen hidden points. The authored level, input and sound-event routing required no changes.

The production build, 13 Vitest tests and 4 Playwright tests passed. The sampler generated 235,840 points in about 393 ms in one local Node run before GPU setup. That timing does not cover hardware frame time or pulse cost. Chromium verified the reveal, full fade, keyboard flow and exterior colors. The existing bundle-size warning remains. No Kiro session ran for this update.

Follow-up tuning on task 5.2 increased local density contrast and gave about one in ten points a larger sprite. The build, 13 unit tests and 4 browser tests passed.

## 2026-11-27 · creature art prototypes

Added three seeded red point-cloud silhouettes with fixed placements. The Brute appears in the facility, the Crawler on the forest trail and the Stalker near the clearing. The creatures use depth occlusion and idle sway with reduced-motion support. They are visible without pulses. Hearing thresholds, movement, collision and attacks remain deferred. The proposed sensitivity order from least to most sensitive is Brute, Crawler, Stalker.

The production build, 16 Vitest tests and four Playwright tests passed. The unit suite checks each model's dimensions and seeded reproducibility. Browser tests check the Brute and Crawler before any pulse. The bundle-size warning remains. No Kiro session ran for this update.

## 2026-11-27 · spider packs and new silhouettes

Added two authored packs of four spiders and four new point-cloud designs covering the forest trail branches and clearing. The spiders have seeded poses and pack IDs for future coordination. The existing visuals-only behavior applies to every new creature.

The production build, 22 Vitest tests and four Playwright tests passed. Unit tests verify all eight silhouettes and both pack placements. The browser capture shows the facility spiders alongside the Brute.

## 2026-11-27 · walking encounters

Added one-at-a-time encounters, four difficulty tiers, collision-aware pursuit and distance-driven walking animation. The build, 25 Vitest tests and four Playwright tests passed. Hearing and attack behavior are still separate.

## 2026-11-27 · Kiro · acoustic wavefronts

Kiro ran under Claude Sonnet 4.5 and implemented displacement-based footsteps and periodic machinery emitters against SoundEvent. The renderer integration fixed mutable-position snapshots and moved the machinery source outside its cabinet so the occlusion test can see it. The amber control panel now emits through the same event path when activated with E.

The GPU evaluates a spherical crest and fading trail, combines overlapping returns with bounded blending and retains a few dim points longer. The scan pool gives manual pulses priority under load. Per-cell blocker filtering reduces repeated intersection work for frequent footsteps. Headless Chromium was used after T3 preview snapshots timed out twice. The existing bundle-size warning remains. Hardware GPU frame times remain unmeasured.

Final verification passed the production build, 45 Vitest tests and five Playwright tests. A 45-frame manual-wave sample at 960 × 540 reported 16.7 ms median and 16.7 ms p95 in headless Chromium. The browser captures showed cyan surfaces, amber panel returns and red creatures against black.

## 2026-12-03 · connected monster deformation

The monster shader classified every vertex by the sign of its local X coordinate. Opposing arm stretch and shoulder motion were applied to the chest and head on either side of that discontinuity. This opened a visible vertical seam through the body, even when idle.

Replaced the discontinuous side classification with a smooth blend and limited alternating motion to the outer limbs. The torso and head now share continuous lean, twist and breathing. Removed the world-position-dependent animation phase so walking across the level does not change the idle cycle.

A WebGL transform-feedback regression test runs the actual vertex shader through 320 gait, idle and motion states. Paired points on either side of the centre remain within 1 mm. Gameplay captures show the Wraith's connected chest and head during approach. The strict production build and all 55 unit tests passed. The existing bundle-size warning remains.

The complete browser run passed 7 of 10 tests, including both new movement checks. Three existing scenarios failed in the current working tree: the scripted forest route did not reach its expected area label, a rear reveal pixel check did not find its expected monster, and a generic canvas locator matched both the viewport and minimap. Those scenarios need separate follow-up. The movement fix is limited to the vertex shader and regression tests.

## 2026-12-03 · stealth encounter pacing

Moved hunters out of the training room into the west laboratories, northern corridor, machinery hall, service rooms and forest. All authored placements are simulated, with seeded local patrols and an eight-to-thirteen-second initial rest. Quiet patrols avoid the opening and remain within two meters of home.

Hearing now consumes the full existing SoundEvent, including its radius. Walls reduce effective range. A shared encounter director allows one investigation or pursuit at a time, followed by a short cooldown. A first audible signal causes investigation. Sustained loud signals accumulate suspicion and cause pursuit. Hunters follow the last audible position and enter a timed search before returning home when signals stop. The live player position no longer updates their target. Periodic machinery can distract an idle hunter but cannot keep a chase alive.

Added low-frequency awareness and noise feedback to the HUD. The intensity meter follows microphone, movement and manual events. Quiet hunters no longer produce permanent proximity warnings on the minimap or stress music. Monster reveals respect solid geometry again while retaining continuous body deformation.

The existing pending local work on the expanded map, microphone and audio remains integrated. The browser scenarios are updated for the calm opening and explicit sound-driven encounters.

Final verification passed the strict production build, all 56 Vitest tests and all nine Playwright scenarios. The browser exercised the quiet opening, opening the sound-operated drawbridge, investigation, repeated-signal pursuit and loss of pursuit after silence. The forest round trip and pointer-lock fallback scenarios now pass. The published build also includes the previously pending map, microphone, ambient audio and menu integration required by the current runtime.

## 2026-12-03 ? Roaming patrol posts
Hunters now visit shuffled authored posts across their territories, rest between trips and select a seeded starting post per run. Routes preserve the safe opening and use existing collision-aware navigation. Same seed and inputs remain replayable. Verified 58 unit/property tests, production build and all 9 Playwright scenarios. Kiro hooks were not executed in this session.

## 2026-12-03 ? Carry the Kiro signal

Implemented requirements 7.1?7.3. The training-room Kiro ghost uses the official vector outline with seeded surface sampling and eye holes. E picks it up with reach and occlusion checks. It follows the camera while carried. An amber extraction ring in the forest clearing, distance/bearing guidance, a signal countdown, delivery victory and restart complete the objective.

The cargo source extends the existing SoundEvent discriminator. Its normalized event reaches the same renderer, procedural sonar and encounter director. Five seconds after pickup and every 6.5 seconds thereafter, it broadcasts the carrier's current location. Simulation time freezes the schedule during pause. Completion stops future emissions and releases live input/audio/microphone sources. The existing one-responder cap and occluded hearing remain in effect.

Unit/property verification passed 64 tests. Browser checks exercised the full keyboard route from pickup to the forest dock, victory and New run. Inspected the actual carried-logo screenshot, confirming an irregular purple ghost silhouette in the dark scene. Early browser assertions were corrected to account for throttled countdown telemetry and DOM text whitespace. A regression run exposed ambient machinery being reported as player detection. The director now distinguishes machinery distraction from hearing player/cargo signals, with a regression test. The forest traversal browser timeout was raised to 60 seconds for software-rendered CI runs after a timeout during the otherwise successful outward journey.

Kiro specs and tasks were updated manually. No Kiro hook or Kiro-agent execution is claimed. Outstanding limits remain the production bundle size warning, unmeasured ordinary-desktop frame times, and future capture/power-cell mechanics. Next milestone is balancing the carrier's broadcast interval against patrol routes and implementing capture/failure feedback.

Browser regression follow-up: the scripted hearing scenario now supplies a fixed run seed, while normal play retains randomized patrol starts. This makes its expected nearby hunter reproducible. Patrol variation and deterministic replay remain covered by unit tests. The hearing scenario captures its pursuit screenshot once and allows 120 seconds under software rendering. A later audio smoke-test timeout occurred during a long wall-clock pause; its focused rerun passed unchanged.

Final verification: `npm test` passed all 64 unit/property tests. `npm run build` passed with the existing bundle-size advisory. All 11 Playwright scenarios passed across the regression run and focused reruns. This includes pickup/broadcast/pause/reset, the complete keyboard delivery route and victory/restart, dark-scene scanning, ordinary controls, microphone denial, forest travel, panel returns, seeded hearing escalation and loss of pursuit, mouse look, monster deformation and ambient audio. The final focused hearing rerun passed in 48.2 seconds. Browser runs used one worker with Chromium software rendering. No ordinary-desktop frame-rate benchmark was performed.

## 2026-12-04 ? Irregular Kiro screams
Replaced the repeating 6.5-second delay with a fresh random 4?9-second delay after each broadcast. The first warning remains five seconds after pickup. Randomness is injectable for repeatable unit tests. The carried logo now flashes from the recorded emission timestamp rather than inferring it from a fixed interval. Sound events and monster hearing use the existing path. Verified 65 unit/property tests, production build and the focused Playwright pickup/broadcast/pause/reset scenario. The existing bundle-size advisory remains. Started Vite on port 5173. No Kiro hook execution is claimed.

## 2026-12-04 - Emergency escape and voice holds
The west labs now hold the KIRO Core. Inspecting the unpowered hatch reveals the objective. Install the Core at the forest terminal, wait out the 15-second power-up and return to the hatch to win. A red map dot tracks the active objective. Death and victory show time, pulses, hits and health. Discovery, retrieval and escape timings are pacing targets. Full playthrough durations and difficulty still need human playtesting.

The first 30 simulation seconds are protected. Weak movement and voice travel less far for hearing, and the escape raises hunter speed by up to 12 percent. Every hunter remains slower than the player's normal walk at full speed. Species have different reach and damage, and a hit requires an unobstructed nearby pursuing hunter. Spider legs use alternating phases with shared joints. Route smoothing and replanning avoid following obstructed shortcuts.

Voice analysis uses a higher threshold, ambient calibration and noise suppression. Sustained voice holds a renderer scan and reports sound to AI at a slower cadence. Short sounds emit one wave after release. A deterministic browser microphone fixture verified both visual behaviors. Hardware microphone sensitivity still varies by device.

Verification passed the production build and 69 unit/property tests. All 11 current browser scenarios passed across the regression run and focused reruns. The initial scripted escape return caught on forest collision geometry, so the browser route now corrects fixed-step rounding against the visible map marker. The complete keyboard route then passed through victory and restart. T3 offered no reasoning effort setting for Kiro, and the approved Sonnet 4.5 delegation failed before execution due to Kiro's monthly quota.

## 2026-12-04 - Creature movement, voice levels and menus

The T3 Kiro Sonnet 4.5 task ended before execution at the account's monthly quota. The registered Kiro options exposed mode selection only.

The updated simulation eases movement through turns, plants the creature during a strike and checks its target at contact. Unit tests cover a hit and a dodge with identical starting conditions. WebGL checks exercise deformation across the body centreline and forward extension at impact. A visual inspection of the brute and spider in four successive poses confirmed the distinct shoulder strike and low pounce. Overlapping scans now preserve an existing creature return until the next wave arrives.

The recognition threshold above the calibrated floor changed from 0.008 to 0.0068 RMS at default sensitivity. Settings and gameplay share a live microphone level, while the emitted-noise meter combines voice and player-generated sound. The browser delivery test caught an invalid starting meter value caused by multiplying zero by an infinite elapsed time. The corrected meter starts at zero, and the complete delivery and restart test passed. The microphone fixture exercises silence, soft input, louder speech, release and a brief sound. A physical microphone was unavailable for this check.

Inspected the pause and caught layouts at 960 by 540 and compared their button styles with the Enter button in Chromium.
Final verification passed the production build, all 72 Vitest tests and all 11 Chromium Playwright scenarios in one run. Vite reported the existing bundle-size advisory.

## 2026-12-04 - Archive and Core delivery

The archive connects to both northern rooms, and the western maintenance passage links the laboratories to the machinery hall. The hopper patrol moved into the archive. Two reciprocating presses and a specimen carriage use the existing moving-surface renderer. The carried Core is positioned relative to the camera field of view. A yellow square identifies the terminal.

An investigating responder previously needed full pursuit before starting a strike. It now has a contact opportunity while the sound is fresh. Reach, cover, facing, recovery and the protected opening still apply. Gait adds knee flexion, lateral leg articulation and arm lift. Strike poses include a raised lead limb, rake and recoil.

The 1600 by 900 thumbnail uses a Chromium capture from a keyboard-driven run in the west laboratory. The source frame and the version with HEARD and Sound is your only light. are saved separately. The HUD was hidden during capture. No generated scene elements were used.
Verified the production build, all 74 unit/property tests and all 11 Chromium scenarios. The keyboard delivery route reached victory. A separate projection check measured the carried crown in the bottom 10.5 percent of the viewport and verified the visible yellow socket. Browser testing found a carriage emission during construction, corrected by starting sound emission on the first advancing simulation step.

## 2026-12-04 - Strike readability and hunter spacing

Five hunters occupy separate territories. The encounter director maintains 3.2 meters of spacing during movement and continues to admit one responder. Species strike reach increased by 0.30 to 0.35 meters. The wind-up briefly reveals the attacker, and damage still requires range, facing and clear line of sight at contact. Distinct gait poses add heavy landings, forward hunch and delayed head movement, low crawling, or quick spider steps.

The build and 77 Vitest tests passed. All 11 Chromium scenarios passed across the suite and a focused rerun. The footsteps and panel screenshot test timed out with two browser workers and passed in 18 seconds with one worker. The WebGL shader check covered the gait variants, and the complete delivery and escape route passed.

## Five-heart survival and corner navigation

The HUD and results display five hearts. A local strike takes one heart at contact and works even when the hunter has never heard the player. A hunter already in pursuit can follow within short, unobstructed sight. The training room retains its opening protection. Navigation checks round wall corners with the same radius as movement, and closing doors account for creatures in the opening.

The production build and 80 unit tests passed. The 11-scenario browser suite passed, and a separate browser run verified that approaching a quiet hunter removes exactly one heart before restart restores all five.

## Microphone choice on entry

The title screen asks whether to use the microphone before starting a run. Keyboard-only play is focused by default. Emitted noise appears only after the microphone begins calibrating or listening. Browser checks exercised declining, opting in, and continuing with Space after permission denial. The build, 80 unit tests and all 12 Chromium scenarios passed across the full run and a focused rerun. The voice screenshot test now calibrates while paused so the first machinery pulse cannot overlap the silence check.

## Reducing scan and movement stalls

Scan rays reuse inverse directions across blockers. Creature routing computes grid connections on demand after a door changes instead of rebuilding the whole grid. Moving machinery refreshes its point buffers on demand and the minimap caches static drawing. The renderer lowers resolution on sustained slow frames and restores it gradually.

A seven-second walkthrough at 1280 by 720 with repeated manual pulses in software-rendered Chromium produced 79 frames before and 175 after. Median frame time fell from 50 to 33 ms and the 95th percentile from 317 to 67 ms. Frame intervals above 50 ms fell from 45 to 19. This was a local before-and-after measurement, and actual frame rates vary by device.
The production build, all 80 unit tests and all 12 Chromium scenarios passed, including the complete escape route and sustained voice scan.

## 2026-12-06 - Reliable pursuit and body contact

A visible player within 4.5 meters can recruit one pursuing hunter. That hunter follows observed positions within eight meters of unobstructed sight, and uses the existing search and return states when sight is lost. A distant responder can yield to a nearby visible hunter. Crossing a creature's 0.6-meter body radius spends one strike contact, including movement between simulation samples, and the five-heart cooldown still applies.

The production build and all 83 unit tests passed. All 12 browser scenarios passed across the regression run and focused reruns. Initial verification was interrupted by a long machine suspension and timeout failures. The escape route also needed to leave the pickup room before waiting for a broadcast and keep moving while power restores. The revised keyboard route reached victory and restarted with five hearts.
