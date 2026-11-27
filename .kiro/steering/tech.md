---
inclusion: always
---

# Technology

Use strict TypeScript, Vite, Three.js with GLSL, React, Zustand, Web Audio, MediaDevices, Vitest, fast-check and Playwright. Keep simulation on a bounded fixed timestep. Keep fast-changing camera, pulse, audio and creature state outside React.

Store facility geometry in reusable level data. Use unified SoundEvent data for rendering and creature hearing. Creature decisions should replay deterministically. Meter microphone input locally only after opt-in and dispose every stream when leaving or disabling. Reuse buffers and document resource ownership.

Run npm run build, npm test and npm run test:e2e after building for changes that affect browser behavior.
