<p align="right"><a href="README.md">中文</a></p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Plant Survivors — a mobile-first garden survival game: a peashooter auto-attacks zombies in endless survival against rotating bosses">
</p>

<p align="center">
  <a href="https://xiaosang.cc/plant-survivors-ui/">▶ Play Online</a>
  ·
  <a href="https://github.com/holynova/plant-survivors-ui">GitHub Repository</a>
</p>

Drag to move and let your plants attack. Play as one of three heroes across three endless maps with 27 plants and 18 enemy types. Defeating a boss immediately records your milestone and unlocks the next map.

**v0.16.0** Choose a starter in camp or launch your saved lineup in one tap. Elites grant 8 sun and refresh one weapon. Bosses grant 20 sun. Your first boss grants a free weapon upgrade, later bosses refresh the team. A one-hit shield covers maxed builds or a team already ready to fire. Bosses leave at least eight seconds between encounters. [Test results](docs/reward-audit.md)

**v0.15.2** repaints the lawn, moonlit pool and rooftop garden, and refreshes camp icons, hero cards, health and cooldowns. The bridge now matches the crossing where you can move at full speed. Upgrade cards preview their actual effects.

**v0.15.1** Rescaled terrain, scenery and actors across all three maps. Updated the loading art, character portraits, map cards and reward icons. [See in-game comparisons](./docs/reports/scale-art).

**v0.15.0** adds ground collisions, rare healing drops, clearer upgrade and hit feedback, and repacked combat effects. [Mobile battle captures](./docs/reports/combat-readability).

**v0.14.1** paints loading, camp and battle scenery to the screen edges while keeping controls inside the safe area. [Viewport checks](./docs/reports/full-bleed).

**v0.14.0** updates camp navigation, hero portraits, upgrade choices and character scale. [Mobile QA: 252 runtime screenshots across 12 viewports](./docs/reports/camp-refinement).

## Screenshots

<p align="center">
  <img src="./assets/readme/screenshot-lobby.png" width="245" alt="Dave in camp beside the four shortcuts and the expedition button">
  <img src="./assets/readme/screenshot-battle.png" width="245" alt="Boss fight: 02:15 on the clock, the Giant Lord's health bar, your plant lineup facing it">
  <img src="./assets/readme/screenshot-reward.png" width="245" alt="Choose a free upgrade after defeating a boss">
</p>

<p align="center"><a href="https://xiaosang.cc/plant-survivors-ui/"><img src="./assets/readme/qr.png" width="124" alt="Scan to play on a phone"><br>Scan to play on a phone</a></p>

## How to Play

- **Move**: drag anywhere on the screen, either hand works; keyboard controls are also supported.
- **Auto-attack**: plants fire on their own rhythm — you just dodge, avoid skills, and pick up sun to level up.
- **Pick 1 of 3 on level-up**: choose one of three upgrades each time you level; re-rolls are available (limited per run).
- **Evolve**: a main plant at Lv.5 with the right companion evolves. Three evolution paths — 豌豆射手 Peashooter → 烈焰机枪 Gatling Blaze, 寒冰射手 Ice Pea → 霜晶风暴 Frost Storm, 回旋镖 Boomerang → 追风回旋阵 Windchaser Array.
- **Three heroes**: 戴夫 Dave (sturdy apron, high HP and damage reduction), 小葵 Flora (sun affinity, +25% XP), 阿栓 Rusty (overclocked backpack, faster attack and movement speed).
- **Three maps**: 阳光后院 Backyard, 月光泳池 Moonlit Pool, 屋顶花园 Rooftop — each with its own terrain mechanics and rescue objectives.
- **Enemies**: 12 regular zombies (普通 zombie, 路障 cone, 铁桶 bucket, 读报 newspaper, 橄榄球 football, 矿工 digger, 舞王 dancer, 巫师 wizard, 小鬼 imp, 气球 balloon, 喷气 jetpack, 纱门 screen-door) + 2 elites (疾走队长 Swift Captain, 铁桶统领 Bucket Commander) + 4 bosses (巨人领主 Giant Lord, 橄榄球队长 Football Captain, 沼泽大法师 Marsh Archmage, 屋顶机甲 Rooftop Mech) that rotate in — the first appears at 2:15, 2:45 or 3:15 depending on the map, followed by a two-minute schedule.
- **Diamonds** can unlock cosmetic frames or be exchanged for coins. Retreating banks your loot and closes the save immediately.
- **Out-of-run growth**: elites and the boss drop coins and diamonds for unlocking new plants and permanent upgrades; local saves, resumable runs.

## Content

- **27 plants** include 23 possible starters and four passives. Equip up to six active plants and three passives. Your reserves determine which upgrades can appear.
- **Field guide**: the garden guide documents every plant and enemy, with mechanics explained.
- **Garden music box** includes six original ChatGPT Sound themes and 59 effects. Audition each theme in Settings → More audio settings → Background music. Music, effects and danger alerts have separate volume controls. The optional composer-hosted soundtrack requires a connection and manual playback.
- **Sound review** is available under Settings → More audio settings or via `?sounds=1`. Preview or mute any of 59 individual effects, filter by category and review the 26 remixed sounds. See the [combat scale and sound notes](docs/combat-readability.md) in Chinese.

## Run Locally

```bash
pnpm install
pnpm run dev        # Vite dev server
pnpm run build      # Production build
```

## Tests

```bash
pnpm run test:game  # Game logic and campaign simulation
pnpm run test:sites
pnpm run test:mobile
pnpm run test:performance
```

## Tech

- React 19 + TypeScript + Vite; Canvas rendering, with a deterministic simulation core (`src/game/simulation.ts`) testable without the UI.
- Mobile-first: native safe areas, landscape layout, touch gestures, asset preload progress bar.

```
src/Prototype.tsx     Main screen and game flow
src/game/simulation.ts  Combat simulation core (movement / shooting / upgrades / evolutions / Boss)
src/game/plants.ts    27 plant definitions
src/game/enemies.ts   12 enemy definitions
src/game/catalog.ts   Heroes, elites, boss
src/game/renderer.ts  Canvas rendering
src/game/audio.ts     Sound effects and music
src/mobile/           Mobile components (carousel, bottom drawer, keyboard, etc.)
tests/                Game-logic / mobile / performance tests
```
