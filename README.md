# ECHO

**A world you can hear but cannot see.**

Sound is your only light. Silence is your only protection.

ECHO is a first-person browser horror game for Kiroween 2026. The playable slice starts in a dark test room. Send a pulse, follow the corridor around the right bend and walk outside into the forest. The trail forks and rejoins at a clearing. You can return through the same opening.

One red point-cloud monster follows you at a time. The Brute and Shellback are easy. The Crawler, spiders and Wraith are medium. The Maw and Hopper are hard. The Stalker is very hard. Each difficulty changes walking speed and how close the creature follows. Spider packs supply individual encounters.

## Run locally

Requires Node.js 22.12+ and a desktop browser with WebGL 2.

```powershell
npm ci
npm run dev
```

Open the address printed by Vite and choose **Enter the facility**. Walking produces short cyan pulses. Space sends a brighter spherical wave and nearby equipment produces localized repeating scans. The control panel reflects in amber and the active creature appears in red.

| Input | Action |
| --- | --- |
| W A S D | Move |
| Arrow keys or click the viewport and use the mouse | Look |
| Space | Send a sonar pulse |
| E | Activate the amber control panel when nearby |
| Shift | Sprint |
| Ctrl or C | Crouch |
| Esc or P | Pause |

The pause menu lets you adjust mouse sensitivity, master volume and interface motion, or restart the slice.

## Verify

```powershell
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

## Development

Start with [the implementation checklist](.kiro/specs/echoland/tasks.md), [the Codex/Kiro collaboration plan](docs/collaboration-plan.md) and [the development log](docs/kiro-development-log.md). The next milestone connects deterministic creature hearing to the sound events and adds diversion behavior.
