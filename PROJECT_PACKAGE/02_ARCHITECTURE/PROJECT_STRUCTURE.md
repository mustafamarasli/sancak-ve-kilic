# PROJECT_STRUCTURE (v1.0.0)

```
/ (repo kökü)
├─ PROJECT_PACKAGE/
├─ index.html, package.json, tsconfig.json, vite.config.ts, playwright.config.ts, eslint.config.js
├─ public/        icons/, models/ (isteğe bağlı CC0 GLB), audio/
├─ src/
│  ├─ main.ts
│  ├─ data/       civs.ts, units.ts, buildings.ts, ages.ts, techs.ts, strings.ts
│  ├─ sim/        types.ts, world.ts, rng.ts, fixed.ts, path.ts, movement.ts, gather.ts, build.ts,
│  │              produce.ts, combat.ts, age.ts, vision.ts, victory.ts, serialize.ts, map/generate.ts
│  ├─ ai/         controller.ts
│  ├─ render/     scene.ts, camera.ts, terrain.ts, entities.ts, fog.ts, procedural/models.ts
│  ├─ input/      touch.ts
│  ├─ ui/         menu.ts, hud.ts, panel.ts, minimap.ts, styles.css
│  ├─ audio/      audio.ts
│  ├─ save/       store.ts
│  ├─ game/       session.ts
│  ├─ campaign/   (Faz 2)
│  └─ net/        (Faz 3)
├─ worker/        (Faz 3)
├─ tests/         Vitest
├─ e2e/           Playwright
└─ .github/workflows/pages.yml
```
