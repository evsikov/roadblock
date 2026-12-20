# Working on Roadblock

These instructions apply to agents throughout the repository. [README.md](README.md) covers gameplay, controls, balance, and the map format for developers. This guide covers how to make and verify changes.

## Before making changes

1. Run `git status --short` and review the changes in the files you'll touch. The working tree may contain new modules, maps, and artwork that Git doesn't track yet. Preserve other people's changes and leave unfamiliar files in place.
2. Locate the implementation in the code and data. [LEVEL_1_PLAN.md](LEVEL_1_PLAN.md) describes the intended route. Use [level1.json](public/assets/maps/level1.json) for exact coordinates and encounter composition.
3. For a combat bug, reproduce the exact moment first. Record the weapon, player pose, enemy phase, foot coordinates, ammo, and health before and after contact. For a visual bug, compare frames from the same camera position.

## Running and testing the game

- The project uses npm, Vite 7, and Phaser 4. For a fresh checkout, use Node.js 22.12+ and `npm ci`. Reuse existing dependencies if the installed versions are compatible.
- `npm run dev` starts the server on port 3000 and opens the browser. Use the URL printed by Vite. When checking the UI, account for the fixed 800 × 600 game frame and automatic pause on focus loss.
- After changing executable code, maps, or artwork, run `npm run build` and check the affected scenarios in a browser. Use `npm run preview` to test the production build. Check the console and network requests for PNG, JSON, and SVG files.
- The only scripts in `package.json` are `dev`, `build`, and `preview`. If you use a temporary browser script, report the actions and results you checked. Remove any debug globals from `src/main.js`.
- For documentation-only changes, verify commands, paths, links, and descriptions against the repository. Before finishing, run `git diff --check`, review new files, and check the final Git status. Exclude unrelated changes, local `*.sg-rwlock` files, `node_modules/`, and `dist/` from your changes.

## Where to make changes

- [src/main.js](src/main.js) creates the game. [GameScene.js](src/scenes/GameScene.js) coordinates input, scene logic, loading, damage, and the UI. Follow the existing ES module structure. Use relative imports with the `.js` extension, two-space indentation, and single quotes.
- Start with [GroundDodge.js](src/scenes/GroundDodge.js) for dodging, [Gargoyle.js](src/scenes/Gargoyle.js) for the gargoyle, and [ZombieCombat.js](src/scenes/ZombieCombat.js) for zombies. Change the leap logic shared by the stallion and werewolves in [leap.js](src/scenes/leap.js).
- In `GameScene`, check `setupInput()` and `shoot()` for action priority, `getEnemiesInShotLine()` for target selection, and `fireWeapon()` and `updateDiveShot()` for firing. Keep parameters shared by multiple weapons or enemy types in one place.
- Levels share one scene and switch via `scene.restart({ levelIndex })`. Reset state specific to a single run of a level in `init()`. The constructor runs only once. Preserve the intended behavior across levels. Health resets and remaining ammo carries over.
- Global animations and textures may survive a restart. Before registering them, check keys with `anims.exists()`, `textures.exists()`, or `texture.has()`. Remove window and document listeners on `shutdown`. When an action is interrupted, also clear its timers, animation listeners, and temporary objects.

## Simulation rules

- `delta` is in milliseconds and speed is in pixels per second. Multiply speed by `delta / 1000` to calculate displacement. Account for diagonal movement, pauses, and the brief slowdown after a perfect dodge.
- Preserve the order in `GameScene.update()`. First `dodge.advance(delta)` updates protection, then enemies check for contact, and finally `dodge.act()` executes the queued counterattack. This lets an attack on the same frame as a perfect dodge earn the bonus. The hit window in `updateDiveShot()` uses the original frame delta and lasts as long as the muzzle flash.
- Keep voluntary dodges (`dodge`, `isProne`), forced knockdowns (`isFallen`), damage reactions, and grabs distinct. After an interruption, check that visibility, weapon, pose, and movement return to the correct state. Use `event.repeat` to distinguish a held key from a fresh press.
- Keep the contact frame, ammo consumption, damage, and visual reaction in sync. A single shot can damage each target only once. The shotgun can hit multiple distinct targets. The gargoyle takes fixed damage per hit even after a perfect dodge.
- Use the ground contact point for depth sorting and navigation. For the player, use `player.y + playerBodyHeight / 2`. For a grounded zombie, use `footY`. For leaps, use `jumpBaseY` and `enemyFootY()`. The gargoyle has its own `footY` line. Sprite height above the ground changes independently.
- An enemy can remain visible after leaving combat. For example, the defeated gargoyle becomes inactive but stays on the road. When selecting targets, check each enemy's state and membership in the active group.

## Maps and assets

- Maps live in [public/assets/maps](public/assets/maps/). Read the [layer table](README.md#maps-and-artwork) before editing. Preserve layer and object names, property types, relative TSX paths, and unique Tiled IDs. Review the diff for accidental reformatting of the entire map.
- [FarmRoad.js](src/scenes/FarmRoad.js) defines the farm geometry. Use `edge()` for boundaries, `move()` for movement and knockback, `clear()` to check a direct path, and `detour()` to find a way around obstacles. Obstacle bounds already include half the player's width. When adding an obstacle, match its footprint to the artwork in [drawFarmRoad.js](src/scenes/drawFarmRoad.js).
- [farmLandscape.js](src/scenes/farmLandscape.js) builds the road surface along both edges and caches it in sections. Check the seams while moving. Level 2 has no `farmRoad`. Use `getRoadPlayAreaTopAt()` and `getRoadPlayAreaBottomAt()` in shared code.
- Assign new scenery to the appropriate layer with `registerParallaxLayer()` or `addToParallaxLayer()`. Check scroll speed, depth, visibility toggles, and the [parallax guide](PARALLAX_LAYERS.md).
- In `preload()`, use paths relative to `public/`, such as `assets/sprites/name.png`. Match filename case and preserve Vite's relative base path for GitHub Pages. The build includes everything in `public/`, so keep temporary frames and reports elsewhere.
- For [generated atlases](public/assets/generated/sprites/README.md), cross-check `sprite-sheet-alpha.png`, `manifest.json`, row names, and frame durations. For regular sprite sheets, verify cell dimensions in `load.spritesheet()`. Check transparency, ground contact, mirroring, and the impact frame. The player's internal pistol key is `gun`. Some asset names use `pistol`.
- When controls change, update the hints in `showPauseOverlay()` and the README. When layers change, also update `PARALLAX_LAYERS.md`.

## Manual test scenarios

Choose the rows relevant to your task. Test both maps when changing shared functions.

| Area | Actions and expected results |
| --- | --- |
| Game start | Step right to trigger a single gargoyle. Zombies should appear only after the encounter ends or the player passes the burning car |
| Gargoyle | In one run, drop before the cue. In another, wait until the gargoyle extends its claws. Check the bone throw, dive, wing hit during the muzzle flash, and a miss when aiming to the side. In separate runs, verify that it takes 5 kicks, 2 pistol hits, or 1 shotgun blast to win |
| Zombies | Sidestep a lunge, then take an attack while prone. Check that a kick from the ground pushes back one zombie and leaves it alive. Line up two zombies and test the uppercut |
| Grabs and finishing moves | Pause during a grab. After resuming, test both a fresh keypress and a timeout. Check that a crawling zombie can bite and that stomping it uses no ammo |
| Road | Cross the checkpoint in both directions. Test diagonal movement, tight corners, knockback into a fence, mud, and fire. Zombies should navigate around obstacles |
| Level transitions | Press `O` to jump to the stallion. Test its leap, defeat it, and exit to the right. Use `I` and `U` to visit the forest and return to the farm. Check for duplicate input handling or animations |
| Graphics | Compare the same camera positions before and after the change. Toggle `M`, the layer number keys, and `B`. Check that the UI stays on screen and sprites stay grounded |
