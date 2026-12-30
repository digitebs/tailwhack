# Tailwhack

A low-poly 3D platform action game in TypeScript and Three.js. You are a dino with a spiked tail; get the last egg back from the volcano.

## Run it

    npm install
    npm run dev       # play and edit, reloads on save
    npm run typecheck # check types only
    npm run build     # check types, then build to dist/
    npm run preview   # serve that build

## Where things are

| Path | What it holds |
| --- | --- |
| `src/config.ts` | Speed, jump, whack reach, island colours |
| `src/world/level.ts` | Island layout |
| `src/world/props.ts` | Checkpoints, amber, crates, eggs, platforms |
| `src/world/scenery.ts` | Plants, volcano, clouds |
| `src/entities/` | Dino, enemies, boss, player movement |
| `src/ui/` | Hearts and hints, minimap and full map |
| `src/core/` | Rendering, low-poly shapes, collision, sound, particles, big effects (`spectacle.ts`) |
| `src/main.ts` | Frame loop |

All models, animation, sound and music are made in code; there are no asset files.
