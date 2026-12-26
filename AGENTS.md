# Mobile Prototype Agent Guide

## Prototype Instructions

In ChatGPT Work Mode, run `sites-preview start "$PWD"`, open `http://terminal.local:4173/` in the cloud browser, and verify the rendered app and its primary interactions. Keep that preview open and tell the user to inspect it in the cloud browser; do not present the local URL as a user-facing chat link. In Codex Desktop, run the local server yourself, open the preview in the in-app browser, and provide the clickable local URL. Do not deploy to Sites unless the user explicitly asks to share, publish, or deploy. Do not give the user server-start instructions when you can run it.

Before planning or implementing any mobile-app change, read this `AGENTS.md` in full. It is the source of truth for the template's runtime and component guidance.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

## Editing Boundary

- Build app-specific UI in `src/Prototype.tsx` and `src/prototype.css`.
- Treat `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `src/mobile/`, `public/assets/iphone/`, `public/assets/android/`, `public/assets/status/`, `vite.config.ts`, `worker/index.js`, and `scripts/prepare-sites-build.mjs` as protected runtime files. Do not edit, replace, remove, or recreate them unless the user explicitly asks to change the mobile runtime itself. For an explicit runtime change, update the affected lock hashes only after verifying the new runtime behavior.
- Run `npm run check:runtime` before preview or handoff. If it fails, restore the protected runtime instead of weakening or bypassing the check.
- `npm run build` preserves the mobile runtime and prepares the static Cloudflare Worker output required by Sites. Before a Sites handoff, confirm `dist/client/index.html`, `dist/server/index.js`, `dist/.openai/hosting.json`, and source `.openai/hosting.json` exist, then run `npm run test:sites`. Do not replace this project with a Vinext starter.

## Runtime Contract

- Preserve the mobile device runtime unless the user's task explicitly asks otherwise. Do not replace it with a standalone page. Visual fidelity applies to app-owned content inside the device screen, not to template-owned device chrome.
- Keep `App` composed around `PhoneFrame` -> `KeyboardProvider`, with `StatusBar`, app content, `HomeIndicator`, and `KeyboardDock` mounted inside the phone frame. `StatusBar` and the iOS home indicator are overlaid device chrome. When the Android keyboard is closed, the app viewport reserves the protected navigation-bar region instead of painting behind it. When the Android keyboard is open, preserve the current full-screen keyboard layout: its asset includes the IME navigation strip and the separate black navigation bar is hidden. iOS screens continue to paint behind the home-indicator area and own their safe-area content padding.
- Preserve the `iPhone` / `Pixel 10` device picker and both calibrated device presets. The Pixel screen is `427 x 952`; its `32 x 32` camera circle and `public/assets/android/navigation-bar.svg` bottom navigation bar are protected device chrome, not app content.
- Preserve the device picker's intentionally lightweight Codex styling in the top-right corner: its trigger wrapper is borderless and transparent, its trigger sizes to content, and its right-aligned menu uses the compact 3px inset plus the specified hairline and elevation shadow layers. Keep the prototype root and default app screen white.
- Preserve `StatusBar` as live device chrome, including its platform-specific typography, source status-icon assets, and spacing. Pixel 10 uses Roboto, Android indicators, and 32px top, left, and right padding. iPhone uses its iOS indicators, system typography, and calibrated spacing. Do not hardcode screenshot times like `9:41` into the status bar, replace its real-time clock, or move status bar content into app markup unless the user explicitly asks for a fixed/mock device time.
- `PhoneFrame` owns the calibrated device frame, screen portal, device picker, camera cutout, and custom cursor. Keep device assets in `public/assets/iphone/` and `public/assets/android/`; if an asset fails to load, repair the asset path or restore the asset instead of removing the frame, keyboard, or image render.
- Use `MobileScroll` directly for simple single-screen prototypes. Use `FlowStack` for conventional multi-screen flows whose routes can own their fixed header and footer; when using it, define each route as a `FlowScreen`: `{ id, header?, headerHeight?, footer?, footerHeight?, render }`, and use `flow.push(screen)`, `flow.pop()`, and `flow.replace(screen)` from `FlowStack` render callbacks or `useFlow()` instead of introducing another router.
- Use `Carousel` for a carousel, horizontal rail, swipeable cards, image or media strip, horizontally scrollable cards, chip rail, or other horizontal collection.
- For a layered app shell—such as a persistent composer, independently presented sheet, pushed/peek sidebar, or app-wide transition—compose directly in `Prototype.tsx` rather than forcing it through `FlowStack`. Keep app-owned fixed chrome as sibling layers outside `MobileScroll`.
- When using `FlowScreen`, put route-owned fixed headers or footers in `FlowScreen.header` or `FlowScreen.footer`. Set `headerHeight` to the visible app-toolbar height; `FlowStack` adds the device's top safe-area/status-bar inset automatically. Do not include `StatusBar` or its height in the header. Set `footerHeight` to the full app-footer height. `FlowScreen.footer` is an overlay, not reserved layout space; screens using it must add their own bottom content padding such as `padding-bottom: calc(var(--flow-footer-height) + var(--mobile-safe-area-height) + 24px)` so final content can scroll above the footer while still painting behind it.
- Render only scrollable content inside `MobileScroll`; it is for content that should move with scroll and rubber-band overscroll. Keep app-owned headers, nav bars, tabs, composers, and overlays outside it. This keeps scroll physics, safe areas, keyboard insets, scrollbars, and drag click suppression active without letting content paint under fixed chrome.
- Buttons, links, cards, and images inside `MobileScroll` should still allow drag scrolling when the pointer moves beyond tap slop. Use `data-scroll-drag="ignore"` only for rare controls that must own the drag gesture themselves.
- Do not add `var(--keyboard-height)` to ordinary screen/content padding inside `MobileScroll`; the scroll viewport already shrinks above the simulated keyboard. For custom fixed composers, search bars, or toast chrome, use `useKeyboardInsets().bottomInset`. It is relative to the app viewport: Android returns `0` while the closed-keyboard viewport already reserves navigation, then returns the keyboard height while open; iOS continues to clear the home indicator while closed and ride directly above the keyboard while open. Do not pin custom bottom chrome to `bottom: 0` or only `keyboardHeight`.
- Use `KeyboardInput`, `KeyboardTextarea`, or `MobileTextField` for every text-entry control. A raw `input` or `textarea` disconnects focus, keyboard animation, safe-area insets, and attached surfaces.
- Use `BottomSheet` for phone-scoped sheets. Its props are `open`, `onOpenChange`, `title`, optional `description`, optional `snap`, and `children`; it renders through the phone screen portal and dismisses the keyboard before opening.

## Horizontal Carousels

- Use `Carousel` for horizontally draggable cards, images, media, chips, or other horizontal collections. Do not recreate these with `overflow-x`, custom pointer handlers, or a generic div.
- `Carousel` can be nested directly inside `MobileScroll`. It owns horizontal gestures and automatically yields vertical gestures to the parent.
- Never put `data-scroll-drag="ignore"` on or around a `Carousel`; doing so prevents vertical parent scrolling when a gesture begins inside it.
- Do not add CSS scroll snapping to `Carousel`; its runtime owns momentum and release motion.
- Use `data-scroll-drag="ignore"` only when a control must prevent parent scrolling in every drag direction.

See `src/mobile/COMPONENTS.md` for the full component and gesture contract.

## Keyboard Rule

The simulated keyboard is a separate top-layer component. Before presenting anything that behaves like iOS navigation or modal UI, dismiss it first.

Call `keyboard.hide()` before:

- pushing, popping, or replacing FlowStack routes
- opening bottom sheets, action sheets, dialogs, menus, or navigation sheets
- starting transitions where the destination should not inherit text-input focus

`FlowStack` already hides the keyboard for `push`, `pop`, and `replace`. `BottomSheet` already hides it before opening. If you add new modal/sheet/navigation primitives, follow the same rule.

When a composer, search surface, or other keyboard-attached component closes, call `keyboard.hide()` in the same event before changing that component's open state. Position attached surfaces from `useKeyboardInsets()` rather than a separate timer or visibility flag so both dismiss together.

When any text-entry control loses focus, dismiss the simulated keyboard. If the control is custom or does not use the runtime's keyboard-aware fields, handle its blur event and call `keyboard.hide()` explicitly. Keep the keyboard open only when focus is moving directly to another text-entry control that should share the same keyboard session.

## Interaction Rules

- Do not trigger buttons or inputs after a pointer has become a drag. Preserve the drag suppression behavior in `MobileScroll`.
- Do not allow native browser image/file dragging inside the phone frame. Preserve the phone-level `dragstart` suppression and non-draggable image styles so scroll drags that begin on images still scroll the prototype.
- Use `KeyboardInput`, `KeyboardTextarea`, or `MobileTextField` for text entry so the simulated keyboard and safe-area insets stay connected.
- Fixed phone chrome should not animate with pushed screens. Screen content can animate; the status bar, camera cutout, and preview chrome should stay put.
- Keep the keyboard below the home indicator/safe area layer in z-index, and above ordinary app UI while visible.
- Keep the home indicator as the topmost safe-area layer in the z-index above everything else in the prototype.

## Selected design direction
User chose option 1, 经典后院, and explicitly requires strict fidelity to `/Users/sym/code/plant-survivors-design/concepts/01-classic-garden.png`. Preserve its nine scenes, warm wood/parchment/yellow controls, large illustrated hero regions and mobile gameplay HUD. Do not blend the other concepts. Scope currently is an interactive UI prototype; battle and data are demonstrative.

User authorized a complete playable game, staged testing, and deployment under https://xiaosang.cc/plant-survivors-ui/ on the portfolio Worker. Preserve the selected classic garden art and protected mobile runtime.

2026-11-16: User requires full in-game character animation, hit reactions, death, attack FX and audio. Do not deliver static sprites sliding across the ground or describe still reference art as runtime evidence. Validate animation transitions and audio in the running game.

2026-11-16: Maintain three playable heroes with functional traits, mid-wave elites and final boss, weapon cooldown HUD and plant/hero/enemy field guide. Walking must remain grounded and independent of plant attacks. Projectiles must be visually and mechanically distinct; boomerangs return to the moving player and hit on both legs.

2026-11-16 USER OVERRIDE: This is a real phone game, not a phone simulator. The user explicitly authorized replacing the mobile runtime entry. App must mount the full-viewport game without PhoneFrame, fake status/navigation bars, keyboard, cursor or device picker. Use native touch scrolling, dynamic viewport sizing and env(safe-area-inset-*). Preserve legacy runtime source for its standalone fixtures, but do not mount it in the game. The earlier simulator contract is superseded for production. Update only the explicitly changed App.tsx lock hash after responsive verification. Test common real viewport sizes and orientation changes.
User also requires larger, threatening elites and slower progression; compare before/after using the same seeded bot and retain its limitations.

2026-11-16: User requires grounded contact shadows, meaningful elite/boss coin and diamond loot with persistent unlocks, a broad mechanically distinct plant/enemy roster researched across PvZ generations, a large scrolling world with camera follow and optional distant boundaries, and polished readable attack telegraphs. World positions must not rescale when the viewport changes. Preserve the existing classic garden art direction.

2026-11-16: User requires mobile movement from any blank battlefield touch location, for either hand, with immediate response and a subtle temporary joystick. Preload resources with a real progress bar before entry. User requests original PvZ music for personal testing; use the author's official soundtrack player, label its online/manual playback requirement accurately, and never describe the synthesized garden loop as the original recording.

2026-11-17: User requires a project-wide design system and repeatable mobile QA with saved screenshots and an HTML report. `src/design/tokens.json` is the color/spacing/type source; generate CSS and run `check:design` after changes. Enemy danger areas must use the warm-red family, while sunlight XP uses gold and plant cooldowns use green. Ground warnings must share geometry with actual damage. Keep benchmark hooks DEV-only, preserve entity counts and damage in performance tests, and clearly distinguish Chromium viewport/CPU emulation from physical phone measurements. Run `test:mobile` for the fixed 12-profile matrix and retain failures plus final screenshots in the report.

2026-11-17: User requires removing the pale vertical path strips from the scrolling lawn. Keep the grass continuous; do not reintroduce a full-height tinted path overlay.

2026-11-17: Player health must be graphical with visible loss, injury animation and prioritized injury sound even under dense combat. Performance optimization must preserve gameplay and fixed stress counts; retain baseline and optimized evidence. Close task-owned test resources after validation.

2026-11-17 v0.10 user requirements: Runs have no time limit and no automatic victory; survive until death or explicit retreat. Repeating boss/elite milestones must preserve map unlocks. Use generated raster art for attacks, effects, coins and map decor; keep source/provenance. Ground warnings should be soft fills with minimal outlines. Random healing pickups stay on the ground when health is full. Correct balloon/imp atlas bounds. Enemies must differ in motion, speed and attack timing. Show Lv.5 weapon transformations and all locked plants (gray, with coin unlock explanation). Equipped weapons orbit the hero with shared projectile origins; Dave's cart must contain no baked-in plants. Use integrated encounter progress/health bars instead of boss/elite toasts. Three biomes must have distinct ground textures, decor and terrain behavior. Preserve all fixed-load performance and 12-size mobile evidence; screenshots must come from the running project.

2026-11-17 HUD design feedback: The user rejects the dense battle header and requests three radically simplified prototypes before choosing an implementation. Plant cooldowns must remain visible at all times in every proposal. Keep the classic garden assets; show ordinary combat, boss combat, low-health and pause/detail states. Do not interpret a prototype choice request as approval to replace the live HUD.

2026-11-18: User selected HUD prototype A (single top survival line, top-edge XP, always-visible active-plant cooldowns). Move currency, wave/kills, minimap and encounter forecasts to pause. User specifically rejects realistic props that mismatch original PvZ: use original 2009 screenshots as style evidence, chunky outlined tombstones/bushes/rocks, quiet ground, consistent base anchors and contact shadows, clean non-halo loot. Keep gameplay collisions/rewards unchanged; verify live screenshots and fixed-count performance.

2026-11-18: User selected the full-game Forge concept at `docs/prototypes/full-ui/forge.webp`. Match that board's navy and cobalt UI, light-blue information panels, amber actions, and left-side camp navigation. Use the project's existing Dave with empty cart as the camp hero. Map, hero and plant loadout are separate steps. Keep the approved single-line survival HUD, gold top-edge experience, visible plant cooldowns, and actual game state and values in UI.

2026-11-18: User asked to publish the current Forge implementation first, then redo its UI with the reference proportions and sizes except plant and character art. The published v0.12.0 baseline is 838e74b554da78fd7285fade3ac982c44c58cf77. For the precision redo, fit the 202 × 408 per-screen source artboard uniformly in portrait and check the control boxes documented in `tests/forge-geometry.mjs`. Match the selected Forge mock's compact purple XP bar under vitals in portrait. Keep the playable HUD and controls functional, with scrollable content and touch targets that fit compact views.

Camp rail has exactly four destinations: field guide, permanent growth, plant unlocks, and tutorial. Hero and loadout selection belong to the departure flow. Match the Forge reference with a standing Dave in camp, close-cropped busts and layered selection badges in hero cards, and three green upgrade choices with concise real effects. Measure visible sprite pixels separately from the padded animation frame.

On every phone aspect ratio, paint loading and camp scenery and battle terrain edge to edge. Fit interactive controls inside the safe area independently; never letterbox the artwork to the 202 × 408 reference board. Verify with the production build and node tests/full-bleed.mjs.

Use visible (nontransparent) standing height as the battle scale reference, not atlas frame dimensions. Ground texture sampling density is separate from its physical world span. Audit UI art at mobile DPR, export from the original where available, and keep native lettering sharp.

2026-12-26: User requested ChatGPT Sound for the score and a full replacement of the sound effects. Original game music is optional. Keep the new recorded effects independent of the music source.

2026-12-26: The user finds piercing effects unpleasant. Keep the individual sound audition and persistent per-cue switches. Keep flying projectiles solid, scale to painted pixels at the 390-unit short axis, and check the hero silhouette, danger zones and enemy shots under six-weapon fire. See docs/combat-readability.md.

2026-12-26: The user requested a complete UI rethink and identified selecting a plant to start a run as the key friction. This supersedes the mandatory map → hero → loadout sequence and the fixed Forge board measurements. The new camp launches the saved plan directly. Keep choosing a single starter separate from picking optional level-up candidates. Test repeated browsing, switching a full roster, cancel, old saves and the actual battle pool. Keep the single survival line, always-visible cooldowns, full-bleed art and native safe-area controls.

2026-12-26: Elite and boss kills should grant a clear benefit during the current battle as well as resources for future runs. Keep immediate sun, boss choices and milestone persistence covered by tests/rewards.test.mjs and tests/reward-audit-browser.mjs.
