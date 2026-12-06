# ECHO requirements

ECHO is a first-person browser horror game set in an abandoned underground research facility. The player uses sound to reveal the world. The same sound can give away their location. The vertical slice validates navigation by echo from a dark room and corridor into a forest. The powered emergency exit, creature, microphone and full audio mix belong to later milestones.

## Glossary

- **Sound event** carries a world position, normalized intensity, maximum radius, source and simulation timestamp.
- **Return** is a lit surface point reached by an acoustic pulse.
- **Occluder** is solid facility geometry that blocks a direct path between two points.

## 1. Enter and navigate the facility · vertical slice

1.1 When the player activates the title screen's Enter button, the game shall place them at the room spawn, facing the passage, and show a prompt to send a pulse.

1.2 While playing, the game shall support WASD movement, mouse look with pointer lock and adjustable sensitivity, arrow-key look, Shift sprinting and Ctrl or C crouching.

1.3 While the player moves, the simulation shall prevent passage through solid walls and obstacles and preserve comparable travel distance across supported update rates. The corridor and its turn shall be walkable. The open doorway shall allow travel both ways between the facility and a forest trail. Both branches shall lead to the same clearing.

1.4 When the player presses Escape or P, or releases active pointer lock, the game shall pause. Resume shall preserve position and pulse state. Restart shall restore the spawn and clear pulses.

## 2. See with sound · vertical slice

2.1 Before emitting a pulse or after all returns expire, the world renderer shall show a dark scene with no illuminated geometry.

2.2 When the player taps Space while playing and off cooldown, the game shall emit a sound event at their current position. An expanding spherical pulse shall progressively light seeded, surface-bound point returns with clustered and sparse areas. Nearby surfaces and surfaces facing the source shall generally return more light. Individual returns shall vary in size, brightness, glow and decay. Structures and trunks shall scan blue. Floor and trail scatter shall shift from warm near returns to cooler distant returns. Foliage shall use blue and green accents. The game shall play a procedural sonar tone when audio is available.

2.3 When a return is beyond the event radius, blocked by solid geometry or past its fade interval, it shall contribute zero visible light. Solid geometry shall also block the camera's view of lit surfaces behind it.

2.4 The game shall clamp sound intensity and radius to configured limits. Increasing intensity shall never decrease the maximum radius. Each pulse shall expire after the last possible return fades.

2.5 The player shall be able to start, scan, navigate, pause and restart using the keyboard alone with microphone access denied. The slice shall make zero microphone requests and offer a master volume and an interface reduced-motion setting. A low-frequency location label shall distinguish the facility, forest trail and forest clearing.

## 3. Hear and be heard · next milestone

3.1 When the player takes a step, sprints, crouch-walks, uses the control panel or triggers machinery, the game shall publish a sound event through the same path as a manual pulse. Footsteps shall be based on actual travel. Sprinting shall produce stronger events than walking and crouch-walking shall produce weaker events.

3.2 While the creature is active, renderer and creature hearing shall consume the same events. Hearing shall reject events beyond valid range and apply simplified occlusion. The creature shall investigate the last audible origin and shall require a defined perception signal to acquire the player.

3.3 Given identical initial states and event/update streams, the creature shall produce identical decisions and routes. Its supported states shall be Idle, Patrol, Investigate, Search, Chase and Return to patrol. It shall navigate traversable paths and abandon stale detections. Quiet movement, cover and machinery distractions shall offer testable ways to evade it.

3.4 The renderer shall show amber interactive returns and red creature returns when reached by a pulse and visible. The HUD shall report noise intensity without announcing on every simulation step.

3.5 The training room and first corridor stretch shall contain no hunter spawn. Hunters shall rest initially and patrol seeded local territories outside the training area. All placements shall be on walkable authored ground.

3.6 A sound event may recruit at most one responding hunter at a time. The first audible signal shall cause investigation. Repeated loud signals shall increase suspicion and escalate into pursuit. A creature retains its last observed position. New targets require an audible event or short-range unobstructed sight. After four seconds without a new audible signal, it shall search briefly and return home.

3.7 Hearing range shall be bounded by the event radius, species sensitivity and occlusion. Quieter voices and crouching shall carry less far than loud signals. Routine machinery may distract a resting hunter, but shall not renew an existing pursuit. The HUD shall show decaying player noise and discrete encounter awareness.

3.8 Hunters shall travel between shuffled, walkable patrol posts within authored territories, rest between trips and vary initial posts between runs. A supplied run seed shall reproduce the same starting positions and patrol decisions. Patrol routes shall avoid the training area.

## 4. Restore emergency power and escape · later

4.1 The handcrafted facility shall include a training area, narrow corridors, research rooms, machinery rooms and hiding areas. Target first completion time is five to ten minutes, measured in desktop playtests.

4.2 When the player presses E near a reachable object, the game shall apply the corresponding interaction once per press. The player shall be able to collect three distinct power cells. Duplicate collection shall have no effect.

4.3 When the player tries the exit before installing all three cells and restoring emergency power, it shall stay locked. Once power is restored, interacting with the exit shall end the run in victory.

4.4 On capture, the game shall show a game-over screen. Victory and game over shall support restart. The HUD shall show objective progress with readable contrast.

## 5. Optional microphone and spatial sound · later

5.1 Only explicit opt-in shall request microphone access. Denial, unavailability or lack of support shall leave keyboard pulses available. Microphone samples shall be analyzed locally in memory and shall never be recorded, uploaded, transmitted or persisted.

5.2 Calibration shall establish an ambient noise floor. Sensitivity, smoothing, thresholds, release hysteresis and cooldown shall allow distinct peaks to pulse without repeated firing from sustained noise. Disabling the microphone, leaving a run or superseding a pending permission request shall stop all associated tracks, including streams returned late.

5.3 After a user gesture, the audio graph shall support independently configurable master, ambience and effects levels with conservative gain and spatial cues for direction. Add sonar, distant steps, creature breathing, electrical machinery, stress heartbeat and objective feedback.

## 6. Maintainability and verification

6.1 Use strict TypeScript, Vite, Three.js, React, Zustand, GLSL where useful, Web Audio, MediaDevices, Vitest, fast-check and Playwright. The game shall be playable without external model assets or runtime services.

6.2 The engine shall use a bounded fixed-step simulation, reuse GPU buffers, and release frame callbacks, browser listeners, renderer and audio resources, and microphone tracks on their lifecycle boundaries. React shall receive discrete session changes and throttled UI telemetry.

6.3 Tests shall cover sound bounds and monotonicity, expiry, occlusion, collision, keyboard flow and denied permission. When the relevant features exist, add properties for valid hearing range, deterministic creature decisions, unique collection and exit locking, plus browser tests for microphone denial after opt-in.

6.4 Each milestone shall link test evidence, outstanding risks and follow-on work in the development log. Before release, record frame times on an ordinary desktop with adjustable graphics quality.



## 7. Carry the Kiro signal � delivery milestone

7.1 A new run shall place a seeded point-cloud rendering of the Kiro ghost in the training room. Sound shall reveal it, and E within 1.8 m and unobstructed line of sight shall pick it up.

7.2 While carried, the logo shall follow the player's view. The HUD shall identify the assigned forest extraction dock, approximate range and relative direction. Interacting with the dock before pickup or from outside reach shall not complete the objective. Delivery shall complete exactly once and show a restartable victory screen.

7.3 The carried logo shall emit a normalized cargo SoundEvent at the carrier's current world position after five simulation seconds and at independently randomized intervals of 4?9 seconds thereafter. Rendering, sonar feedback and creature hearing shall receive the same event. Hearing shall retain existing range, occlusion and single-responder rules. Pausing shall freeze the cadence. Delivery and restart shall retire the old signal schedule.

## 8. Emergency escape, risk and voice
- 8.1. The first 30 simulation seconds disable sound-driven pursuit and protect the training room from damage. Inspect the locked exit to discover the Core objective. The Core is in the west laboratories. A red map marker guides the player to the current objective.
- 8.2. Installing the Core at the forest terminal emits a high-intensity unified sound event. The exit remains locked for 15 simulation seconds. Victory requires reaching and interacting with the powered exit. Discovery, retrieval and escape durations are play targets rather than additional timers.
- 8.3. Creatures can strike a player who comes within reach and unobstructed line of sight, even before hearing them. Each hit costs one of five hearts. Movement speed varies by species. Even when powered up, a hunter cannot outrun the player's normal walk. Death and victory show statistics and can start a clean run.
- 8.4. Voice input shall reject quiet background sound after calibration. A short recognized sound shall emit one wave after release. Sustained voice shall keep one occluded scan visible until silence. Hearing updates are separately rate-limited through the existing sound event system.

- 8.5. Creatures must telegraph a strike, check reach, facing and line of sight at impact, and deal damage at most once per swing. Their visible gait must follow displacement, with a reduced-motion option.
- 8.6. A player enabling voice can check the calibrated microphone level in settings and during play. A quiet room shows zero, a louder voice raises the reading, and a short sound registers before the next sustained scan.
- 8.7. Pause and ending screens use the title button style with a separate action row. The indoor area label and redundant opening pulse prompt are hidden.

- 8.8. Both northern rooms connect to the archive. Moving laboratory equipment remains attached to its scan returns. Only the crown of the carried Core appears at bottom center. The terminal has a visible yellow square. A nearby hunter investigating a recent player sound can strike before full pursuit.

- 8.9. Five distinct hunters patrol separate territories and retain spacing during pursuit. The strike is readable before contact and still requires close range, facing and unobstructed line of sight.

- 8.10. Entering from the title screen offers microphone and keyboard-only play. Device permission is requested only after opt-in. The HUD hides the emitted-noise meter whenever microphone input is unavailable or off.

- 8.11. A hunter can acquire a visible player within 4.5 meters and continue pursuit within eight meters of unobstructed sight. Losing sight leads to the existing memory, search and return behavior. Crossing a creature's body shall register one contact hit with the existing heart cooldown.
