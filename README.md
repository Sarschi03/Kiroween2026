# HEARD

**A world you can hear but cannot see.**

Sound is your only light. Silence is your only protection.

HEARD is a first-person browser horror game for Kiroween 2026. The playable slice starts in a dark test room. Send a pulse, follow the corridor around the right bend and walk outside into the forest. The trail forks and rejoins at a clearing. You can return through the same opening.

The opening room is quiet. Monsters rest and patrol their own territories in the laboratories, machinery hall and forest. A nearby hunter investigates an audible pulse, footstep or voice. Repeated loud signals raise suspicion into pursuit. Stay quiet and move away from the last place you made noise to let the hunter search and return home. The HUD shows whether a sound is being investigated. Noise readings appear when the microphone is active.

Five creatures patrol different areas. A nearby hunter can strike an approaching player, and one at a time responds to sound. Echoes and attack wind-ups reveal red silhouettes through the darkness. You start with five hearts.

## Run locally

Requires Node.js 24 and a desktop browser with WebGL 2.

```powershell
npm ci
npm run dev
```

Open the address printed by Vite and choose **Enter**, then choose whether to enable the microphone. Walking produces short cyan pulses. Space sends a brighter spherical wave and nearby equipment produces localized repeating scans. The control panel reflects in amber and the active creature appears in red.

| Input | Action |
| --- | --- |
| W A S D | Move |
| Move the mouse or use the arrow keys | Look |
| Space | Send a sonar pulse |
| E | Interact with nearby equipment or objectives |
| Shift | Sprint |
| Ctrl or C | Crouch |
| Esc or P | Pause |

The pause menu lets you adjust mouse sensitivity, master volume and interface motion, or restart the run.

## Verify

```powershell
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

## Deploy on Vercel

Import the GitHub repository as a Vite project with the repository root as the project root and `main` as the production branch. The checked-in configuration installs from the npm lockfile, runs `npm run build` and serves `dist`. No project environment variables are required. The deployed HTTPS origin can request browser microphone permission after opt-in. Keyboard-only play works without device access.

## Development with Kiro

The project uses [Kiro's implementation checklist](.kiro/specs/echoland/tasks.md), [workflow and agent profiles](docs/collaboration-plan.md) and [development log](docs/kiro-development-log.md).

### KIRO Core recovery and escape
Scan the waking room with Space, follow the corridor and press E at the unpowered emergency hatch. Follow the objective marker to the west labs, scan to open the laboratory gate, and pick up the KIRO Core. Carry it to the forest terminal and press E to install it. The resulting blast can attract a nearby hunter, and emergency power comes online after 15 seconds. Return to the hatch and press E to escape. Hearts, hits, time and pulses are shown at the end of the run.

The training room is protected for the first 30 seconds, and hunters begin investigating player sounds after that opening. Stay clear of their reach even when they are idle. You start with five hearts and lose one per hit. Quiet movement and breaking line of sight help you survive. The carrying Core broadcasts after five seconds, then at random intervals of 4 to 9 seconds. The red map dot marks the current objective.

Enable voice input in Settings if desired. After a short ambient calibration, sustained speech holds a scan open and brief sounds send a wave once you go quiet. Keyboard scans work with the microphone off.

Kiro ghost outline adapted from [Kiro's official icon](https://kiro.dev/icon.svg). Kiro/AWS retains ownership of its logo.
