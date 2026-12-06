# ECHO technical design

## Vertical slice

The player spawns in a 10 × 6 m test room facing a 2 m wide corridor with a right turn. Two equipment blocks provide occlusion and recognizable landmarks. Walls come from exposed edges of a tile map. Rendering and collision share the same axis-aligned boxes. Floors and ceilings come from the same map. The corridor opens onto a 36 × 32 m forest with two trail branches that rejoin in a clearing. The player can leave and re-enter through the same opening. The forest uses seeded conifer placement, hand-placed rocks and marker posts, and open terrain inside collision bounds. The indoor ceiling stops at the doorway. The player learns the loop from one HUD instruction and the direct feedback of the first pulse.

### Runtime

| Module | Responsibility |
| --- | --- |
| `world/Level.ts` | Procedural layout and spawn in meters |
| `player` | Browser inputs, camera, circle-vs-box collision and bounded movement subdivision |
| `engine` | Session lifetime, deterministic simulation clock and routing of sound events |
| `audio` | Sound event normalization and pulse timing, procedural Web Audio sonar |
| `rendering` | Three.js scene, depth occlusion, sampled geometry and GLSL point sprites |
| `store`, `ui` | Zustand session, discrete pulse count, settings and React overlays |

One requestAnimationFrame loop runs 60 Hz simulation steps and caps catch-up at about 100 ms per frame. Input uses a held-key set. Diagonal movement is normalized. Collision subdivides displacement and resolves planar axes independently so the player slides along walls. Pause clears held input, releases pointer lock, stops sonar and freezes simulation time. Resize updates the camera projection and render dimensions. Restart disposes the old engine before creating another.

### Acoustic rendering

A sound event clamps intensity to 0–1 and maps it to a radius from 1–14 m. The manual event has intensity 0.92 and a 480 ms cooldown. The scan travels at 18 m/s and has a nominal return decay of 1.4 seconds. The level's stable points use seeded sampling over flat surfaces and barycentric sampling on tree meshes. Spatial noise varies density. Continuous wall runs share samples across construction seams, and real edges receive additional points.

At emission, spatial cells and segment tests against the level's blockers select visible points into a reusable index buffer for that pulse. Each pulse uses one indexed draw with shared, static position and surface attributes. GLSL computes arrival, a bright leading crest, a fading trail and strength by distance and incidence. It varies decay and point glow and blends overlaps with a bounded screen blend. Presentation profiles set fade, crest width and bias towards cyan without changing the event radius. The pool prioritizes manual scans when full. During playback the CPU advances elapsed-time uniforms and retires expired pulse slots. The last residual returns can fade for about 2.1 seconds after arrival. Invisible instanced meshes write depth so a wall also obscures already-exposed surfaces from the camera.

Manual scans and footsteps favor cyan, with cooler structural and route-range variation. Amber returns mark the facility control panel, frames and trail posts. The panel emits a local event when the player presses E within range and line of sight. Machinery outside the equipment cabinet emits a quieter periodic pulse. These scan colors are separate from future threat and objective signals. Direct-path occlusion has no reflection-bounce or diffraction model.

| Token | Hex | Use |
| --- | --- | --- |
| Void | `#050709` | Scene and interface background |
| Echo | `#62E5E9` | Active interface feedback and distant route scans |
| Signal | `#D5F5F6` | Bright point cores and primary text |
| Threat | `#FF3B4F` | Creature in later milestones and error state |
| Objective | `#FFBA49` | Door frame and trail markers, plus future interactive returns |

### Audio and lifecycle

Create or resume an AudioContext from Enter or Resume. A low-gain sine sweep with shaped onset and decay provides sonar. The oscillator and its envelope disconnect on end. Engine disposal stops the loop, aborts input listeners, disconnects the resize observer, releases GPU resources, closes audio and unsubscribes store listeners. The renderer caps device pixel ratio at 1.5. The menu's scanner has a reduced-motion path.

## Sound-driven encounters

MonsterModels builds eight seeded red point-cloud silhouettes. MonsterClouds places them using the simulation poses and reveals them with acoustic travel delay, line-of-sight screening and scene depth. The continuous gait keeps torso and head connected.

Hunters are distributed across the west laboratories, northern corridor, machinery hall, eastern service rooms and forest. Seeded rests and short patrols keep them in their own areas and exclude the training room. A shared EncounterDirector admits one responding hunter at a time, then applies a three-second release cooldown. Other hunters keep patrolling.

Perception consumes the unchanged SoundEvent contract. Reach is event.radius times species sensitivity, reduced to 42 percent through solid geometry. Received intensity falls with distance. Events below the audibility threshold are ignored. Audible signals set a copied last-known sound position. Suspicion accumulates at a bounded cadence and decays in silence. The first signal produces investigation, repeated loud signals produce pursuit, and four silent seconds lead to a five-second local search and return home. Machinery attracts resting hunters but cannot refresh an ongoing investigation or pursuit.

Creature decisions use simulation time and seeded random choices. Grid routes use collision clearance and string pulling. Target updates require a heard event. The silent player's current position is never used in decision-making. The HUD receives awareness and decaying noise updates about six times per second.

## Later milestones

- Build the larger facility after the next milestone demonstrates readable sound and pursuit. Store collectible IDs and emergency power as simulation state. Interaction uses distance and direct line of sight. Derive the exit lock from installed cells and restored power.
- Put the microphone behind a small state machine with explicit opt-in, asynchronous cancellation and deterministic sampling logic. A disconnected analyser has no path to the destination. Reset calibration and hysteresis on stream disposal. Use the keyboard path in permission-denial tests.
- Split Web Audio into master, ambience and effects buses. Use listener updates from camera transforms and panners on authored emitter positions. Add authored pacing, objective feedback, game-over and victory before a desktop playtest.
- Offer resolution and point-density presets after measuring baseline frame times. Keep collision and gameplay perception independent of graphics quality.

## Technical risks

| Risk | First mitigation | Evidence to collect |
| --- | --- | --- |
| Darkness prevents orientation | Aim spawn at corridor, make the first pulse reach landmarks, provide keyboard look | Watch first-time players reach the bend |
| CPU raycasting spikes as the facility grows | Only cast on emission, reject beyond radius, keep one point buffer and one instanced depth mesh | Profile emission and frame percentiles before adding room bins |
| Graphics and occlusion drift | Generate both from the authored map and test corridor continuity and blocked rays | Compare screenshots at both sides of a bend |
| Positional hearing feels unfair | Gate acquisition on recorded observations, test audible range and deterministic transitions | Replay known sequences with expected state and route |
| Browser gesture or permission limits | Enable keyboard path by default, handle WebGL startup failure and create audio only after a gesture | Playwright plus a desktop pointer-lock and audio pass |
| Resource leaks across repeated runs | Centralize ownership and pair each subscription, stream and renderer with teardown | Record repeated restart and leave behavior in a lifecycle test and browser profiler |
| AI work overlaps | Assign one writer per module, merge contracts before parallel feature work, cross-review scoped branches | Link branch and test evidence by task ID |

Patrol routes use authored territory posts, shuffled without replacement by each creature's seeded random generator. A fresh cryptographic run seed varies initial posts. The deterministic constructor default remains available for replay tests. Navigation rejects routes through the training area.

## Kiro signal delivery

`DeliveryObjective` owns waiting, carrying and delivered states with reach and segment-occlusion checks. It emits the existing SoundEvent shape with the additional cargo source discriminator, intensity 0.8 and normalized radius 11.4 m. Engine publication routes this event through the same rendering and hearing consumers as manual sounds. No separate sound model or omniscient targeting is introduced. Signals use simulation time and schedule from the current update to prevent catch-up bursts.

`DeliveryCloud` samples 2,200 stable points over a thin extrusion of the official Kiro ghost outline with eye holes. The source is https://kiro.dev/icon.svg, adapted to remove the icon background and retain the ghost paths. The original logo belongs to Kiro/AWS. The logo uses purple point sprites, scan-triggered visibility before pickup and a dim carried silhouette. A seeded amber ground ring marks the extraction dock at (33, -10). Scene depth continues to occlude the points. Both buffers and shader materials are disposed with the engine.

Telemetry updates mission text at the existing throttled rate. Delivery freezes the simulation, releases pointer lock and microphone, silences ambience and opens the victory overlay. The power-cell escape objective remains future work. Cargo risk uses current investigation behavior, with no additional combat or capture mechanics in this milestone.

## Emergency escape update
The older delivery-only ending is superseded by Objectives. The current hatch in the main corridor is inspected first. DeliveryObjective retains pickup, carrying, randomized broadcasts and installation. Objectives owns power-up, escape, health and terminal outcomes. A dedicated terminal sound uses full normalized intensity and a longer/brighter visual profile. The encounter director can transfer its single responder to a creature that hears the alarm if its current responder cannot hear it. Creatures still follow remembered sound locations and must have line of sight and contact range to deal damage.

VoiceScan distinguishes a short sound from sustained voice after calibration. A reserved GPU scan holds the same sampled surfaces visible without wave timing. Its occlusion selection refreshes on a bounded cadence while the player speaks. Held voice uses separate, slower sound updates for hearing. Brief sounds still follow the ordinary wave path. Mic data stays on-device.

### Creature motion and input feedback

Creatures steer toward their next route waypoint and slow down through turns. Travel distance drives the gait. The simulation owns a species-paced attack clock and locks its heading to the observed contact position. The shader and damage check share the impact fraction. A strike has one contact opportunity followed by recovery. A newly emitted echo preserves the previous visible monster return during travel.

The microphone samples local RMS above a calibrated room floor. Attack and release smoothing use elapsed milliseconds. The gated amplitude drives voice reveal and an independently throttled live microphone meter in settings and play. The emitted-noise meter combines live speech with the fading peak from player and carried-Core events. Hearing updates retain their own cadence.

The active roster covers the west labs, north corridor, archive, north forest trail and terminal clearing. The encounter director maintains a 3.2-meter planar separation and limits investigation to one responder. Strike reach is species-specific. A committed strike briefly exposes its red point cloud with scene depth occlusion and fades during recovery.

Objectives owns the five-heart counter and one-heart damage. The encounter director starts a local strike on any unobstructed creature within reach, even before sound acquisition. A pursuing creature tracks the player only within short, clear sight. Navigation checks the full swept circle around wall corners. Door collision changes refresh the route graph immediately, and doors hold open while a creature crosses.

The renderer adapts pixel resolution to sustained frame times and caps the drawing buffer on high-DPI displays. It keeps the simulation on its existing fixed step. The minimap caches static geometry, moving surfaces refresh only for visible or newly emitted scans, and creature navigation computes and caches grid neighbors on demand.
The encounter director admits one nearby visual responder within 4.5 meters. An acquired hunter refreshes the observed position while the player is visible within eight meters, then uses the existing memory and search behavior after cover breaks sight. Swept player movement against a 0.6-meter body contact radius spends one strike contact and uses the existing heart cooldown.
