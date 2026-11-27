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

## Creature art prototype

The creature prototypes use seeded points sampled from procedural meshes. Two fixed spider packs of four appear in the facility and on the northern trail. The Maw has a long split jaw, the Wraith floats on tapered strands, the Hopper balances on folded legs with a long tail, and the Shellback has layered armor and spikes. The Brute has a broad torso and long arms, the Crawler has six splayed legs, and the Stalker has thin limbs and a forked crown. Their red point material uses scene depth and distance fade. Subtle idle sway follows the simulation clock and honors reduced motion. Ambient visibility is independent of sonar during the prototype.

Future hearing design intent assigns the Brute to loud sounds, the Crawler to moderate sounds and the Stalker to quieter sounds. The hearing thresholds and state transitions belong to Kiro's gameplay tasks.

The encounter prototype selects one authored position at a time, routes around solid geometry and uses travelled distance to animate the stride. Species difficulty governs speed and stopping distance. Site selection uses distance hysteresis. Kiro's hearing integration can replace the prototype's direct target input.

## Next milestone · sound and one creature

Extend the existing event routing in GameEngine so any gameplay producer can publish a normalized event once. Process events in fixed-step order. Use actual displacement for footsteps and a source profile for intensity. Keep creature logic pure. Its inputs are simulation time, current nav state, ordered audible events and explicit close line-of-sight observations. Compute a hearing limit from event radius, distance and attenuation through solid geometry. Do not refresh the creature's last known target when sight is lost unless there is a new audible event.

Build a waypoint graph from room and corridor data, then use A* with a stable tie-break on node IDs. Patrol loops a fixed route. Investigate leads to a detected origin, Search checks neighboring waypoints for a limited interval, Chase follows confirmed observations, and Return to patrol rejoins a reachable route point. Add one machinery source to demonstrate distraction. Publish creature transforms to the renderer for red returns. Derive HUD noise telemetry from the same player-generated events.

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
