# Roadblock

Roadblock is a browser beat ’em up built with JavaScript and Phaser 4. Fight your way down a dark road, weave around barricades, and fend off the undead. The camera follows you horizontally. Step up or down the road to dodge an incoming attack.

[Quick start](#quick-start) · [Controls](#controls) · [Combat](#combat) · [Code guide](#code-guide) · [Maps and artwork](#maps-and-artwork) · [Build and deploy](#build-and-deploy)

## Quick start

You'll need Node.js 24 and npm. The lockfile pins Phaser 4.2.1 and Vite 7.3.1.

```sh
npm ci
npm run dev
```

Vite opens the game in your browser, usually at [localhost:3000](http://localhost:3000/). If the port is busy, use the URL printed in the terminal. The project files and the Vite server are all you need to play. Use [Tiled](https://www.mapeditor.org/) to edit maps visually.

The game scales its 800 × 600 frame to fit the window while preserving the 4∶3 aspect ratio. In fullscreen on a 1920 × 1080 monitor, the game fills a 1440 × 1080 area with margins on both sides.

**First encounter.** Approach the arena near the end of the farm road. When the gargoyle hovers and extends its claws, hold `X`. Press `Space` when it flies overhead. If you drop too early, the gargoyle throws a bone. Release `X` and move out of the marked area.

## Controls

**On phones and tablets**, drag the left stick to move in eight directions. Tap **Fists**, **Gun**, or **Shotgun** to equip a weapon. Tap **Attack** to strike, shoot, or break free. Tap **Dodge** to drop briefly, or hold it and tap **Attack** with another finger to counter from the ground. Tap **Pause** for help and **Resume** to continue.

| Keys | Action |
| --- | --- |
| Arrow keys or `W A S D` | Move along or across the road. Moving left or right sets your attack direction |
| `1` / `2` / `3` | Select fists, pistol, or shotgun. Choose your weapon before dodging |
| `Space` or `Z` | Attack. With fists selected, press three times for a combo ending in an uppercut |
| `X` | Tap to drop and get back up. Hold to stay on your back |
| `Space` or `Z` while falling or on the ground | Kick upward or fire your selected weapon upward |
| `Space` or `Z` while grabbed | Press again before the orange bar runs out to break free |
| `Space` or `Z` while standing and facing a crawling zombie | Stomp it at close range. Works with any weapon and uses no ammo |
| `P` or `F1` | Pause and show the controls, or resume play |

The game pauses when the window loses focus. After **Game Over**, reload the page to start again.

### Developer shortcuts

| Keys | Action |
| --- | --- |
| `O` (letter O) | Jump to the current boss before the fight starts. On levels 2 and 3 this skips the remaining enemies |
| `U` / `I` | Load the previous or next level without finishing the current map |
| `M` | Show or hide parallax layer boundaries and status |
| `0`, `4`–`9` | Toggle individual layers. See the [parallax layer table](PARALLAX_LAYERS.md) for key assignments |
| `B` | Toggle shadows cast by characters, trees, and the barrier beside the burning car. Shadows are on by default. Your choice carries over between levels |

## Combat

You start with **10 HP**, 10 pistol rounds, and 4 shotgun shells. Changing levels restores your health and preserves your remaining ammo and selected weapon. Once you reach full speed, you run at 185 pixels per second in any direction.

| Weapon | Base damage | How it works |
| --- | --- | --- |
| Fists | 1, 2, and 3 on successive hits | The first punch interrupts an enemy's windup. The uppercut knocks a surviving zombie backward, potentially toppling enemies behind it or sending it into the fire |
| Pistol | 3 | Hits the nearest target in the line of fire. Allow at least 640 ms between shots |
| Shotgun | 6 against the first target | Knocks down the first zombie. Each subsequent target takes a quarter of the previous target's damage. Allow at least 760 ms between shots |

**Dodging and counterattacking.** Protection against leaps and dives starts 80 ms after you press `X`. If contact occurs 80–200 ms after the keypress, the action slows for 150 ms. Your next counterattack deals 1.5× damage if you land it within 420 ms of game time. The gargoyle takes fixed damage per hit. You can queue an attack while falling. Hold a direction to start running as soon as you get up.

**Mud and fire.** Puddles reduce your speed to 40%. In mud, you have a 40% chance of slipping when firing from a standing position and a 15% chance when punching. A knockdown leaves you unable to act until you get up. The burning car can hurt both you and the zombies. Fire, bites, and zombie strikes can still hurt you on the ground.

### Level 1 — The farm

1. **The gargoyle** waits at the arena near the end of the farm road. When it signals its attack, it decides whether to dive or throw a bone. A bone costs you 2 HP. It takes 5 kicks, 2 pistol hits, or 1 shotgun blast to defeat the gargoyle. A kick can reach it at the bottom of its dive. An upward shot can also clip a wing on the return pass. The defeated gargoyle stays on the road.
2. **Zombies** start appearing once you defeat the gargoyle or pass the burning car. Follow the tire tracks around the cars and hay bales. At the checkpoint, you'll need to double back to the left briefly. Arrows on the ground mark the turns.
3. **The Undead Stallion** (36 HP) blocks the exit. When it rears up, get ready to sidestep its leap or counterattack from the ground. After defeating it, run to the right edge of the map to enter the forest.

### Fighting zombies

- Each zombie has 7 HP. Zombies walk at 45–55 pixels per second, speed up to 75–90 at close range, and lunge at 130–150. When a zombie raises its arms, step up or down. It has already committed to a direction.
- Only one zombie winds up or lunges at a time. Others can move around you. After a hit or bite, you have 800 ms before another zombie can start winding up.
- Line up your feet with the zombie's and punch at close range. A zombie can run into your outstretched fist. Each punch that lands delays the next windup by at least 550 ms, giving you time to continue the combo.
- Hungry zombies speed up sooner, clumsy zombies fall when they miss, and grabbers can seize you while you're standing.
- You have one second to break free from a grab. You need a fresh keypress even if you're already holding attack. A normal hit costs 1 HP and a bite after a grab costs 2 HP. A burning zombie deals 1 extra damage.
- You can walk over a downed zombie. At 1 HP or less, it may start crawling and bite your legs. Get close, face it, and press attack to stomp it.
- Upward shots pass over zombies. A kick from the ground pushes back only the nearest zombie in front of you. It deals up to one eighth of a normal punch's damage and cannot kill. You can push the same zombie back again after 1.2 seconds.
- Punches attract no extra enemies. Zombies normally wake up within 460 pixels along the road. The pistol extends that range to 680 pixels and the shotgun to 1,050. The opening duel and the checkpoint limit when later groups can spawn.

### Level 2 — The flooded forest

Six werewolves enter one at a time as the camera advances. Seven flooded crossings span the whole trail. Both you and running werewolves move at 40% speed in the water. A werewolf can leap across it. Only the smaller mud puddles can make you slip when attacking.

- **Red leap (2 HP).** Hold `X` when you see `HOLD X`. The wolf tracks you until it passes overhead, so stepping aside won't save you. Press `Space` or `Z` during the ascent to queue a kick or an upward shot. The counter fires as the wolf reaches you. A well-timed dodge still earns the 1.5× damage bonus.
- **Amber bite (1 HP).** When you see `STEP ASIDE`, move up, down or back. The wolf bites after 560 ms and can reach you on the ground. Strike during its recovery.

Only one wolf attacks at a time. Both attacks briefly stagger you on a hit and leave you standing.

**The Huntsman (48 HP)** emerges by the hut after you clear the pack. Hold `X` for the sweep and jump. Queue an upward counter during the jump. Step off the amber lane for the wave and slam. Bait a slam onto a stump to pin the trap for three seconds. At 24 HP or below the Huntsman starts chaining two jumps. After the fight, leave through the right edge.

### Level 3 — Black Pine Mill

Weave around the timber stacks and follow the signs to the loading bay. The yellow helmets absorb one pistol shot. An uppercut also knocks a helmet off. Axe workers have 10 HP and a slow 3 HP swing. Stomp crawlers and break the burning workers' grabs with a fresh press of `Space` or `Z`.

- Shoot the red latch from the same lane to release a log across the track. Keep clear of the rolling log and spinning blades (3 HP).
- The upper conveyor carries you right and the lower one carries you left. Both move workers too. Knock them onto a blade with an uppercut.
- When a grate turns orange, move away before the steam costs you 2 HP. The log, saws and steam deal triple damage to workers.

**The Foreman (60 HP)** patrols the loading bay. Hold `X` for the sweep. Sidestep the slam, charge and hook. Line up a charge with a striped post to jam the saw. If hooked, press `Space` or `Z` again within 1.1 seconds to escape a 3 HP hit. At 30 HP or below, lure the Foreman under the cargo and leave the shadow before impact. A falling load deals 10 HP to the boss and 3 HP to you. After the ending, `U` returns to the forest.

## Code guide

| File | Responsibilities |
| --- | --- |
| [src/main.js](src/main.js) | Game setup, screen size, renderer, and Arcade Physics |
| [GameScene.js](src/scenes/GameScene.js) | Asset loading, level creation, input, game loop, weapons, health, boss, werewolves, and UI |
| [GroundDodge.js](src/scenes/GroundDodge.js) | Dodge phases, queued attacks, perfect dodges, and player poses |
| [Gargoyle.js](src/scenes/Gargoyle.js) | Flight, attack selection, hits, and the gargoyle's fall |
| [ZombieCombat.js](src/scenes/ZombieCombat.js) | Group behavior, lunges, grabs, collisions after an uppercut, and finishing moves |
| [leap.js](src/scenes/leap.js) | Leap trajectory, contact, and deflection shared by the stallion and werewolves |
| [FarmRoad.js](src/scenes/FarmRoad.js) | Road boundaries, obstacles, movement, and pathfinding around obstacles |
| [drawFarmRoad.js](src/scenes/drawFarmRoad.js) and [farmLandscape.js](src/scenes/farmLandscape.js) | Props, tire tracks, rendering along the road boundaries, shoulders, and distant scenery |

All three levels share a scene. In `GameScene.init()`, indices `0`, `1` and `2` select the farm, forest and sawmill respectively. The `GameScene` constructor sets player and weapon balance. The individual modules define dodge timing, gargoyle parameters, and zombie behavior.

## Maps and artwork

Open [level1.json](public/assets/maps/level1.json), [level2.json](public/assets/maps/level2.json) or [level3.json](public/assets/maps/level3.json) in Tiled. The first two maps measure 275 × 19 tiles and the third measures 150 × 19 tiles. Each tile is 32 pixels square. Keep the relative links to [ground.tsx](public/assets/tiles/ground.tsx) and [objects.tsx](public/assets/tiles/objects.tsx). Leave the top nine rows of the `ground` layer empty. The scene draws the sky and distant scenery.

Farm objects use world coordinates in pixels. For navigation, use the Y coordinate where the character's feet meet the road.

| Level 1 layer | Editing guidelines |
| --- | --- |
| `road` | Each marker's left edge sets its X coordinate. Its top and bottom define the road edges. The game interpolates both edges between markers. Give each marker a unique X coordinate |
| `roadblocks` | Each rectangle defines an obstacle's footprint. Valid names are `burning`, `pickup`, `wagon`, `hay`, `trailer`, `fence`, and `posts`. Fence sections repeat horizontally and posts repeat vertically. Set the string property `anchor` to `top` or `bottom` to extend an obstacle to that edge of the road |
| `tracks` | The first polyline defines the tire tracks and the zombies' waypoints. Leave at least 32 pixels of horizontal clearance between its vertices and obstacles |
| `mud` | Each rectangle defines one puddle that slows movement |
| `corn` | Tile objects set the X positions of the corn. The scene aligns them vertically with the upper shoulder |
| `zones` | Give each `encounter` rectangle an integer `count` property. Keep one `checkpoint` and one `arena` outside the spawn zones. The checkpoint delays the next group of enemies. The arena's left edge limits the boss's movement |

The forest also uses `road` markers. Each `crossings` rectangle sets the X position and width of a flooded stretch from bank to bank. Each `werewolves` point sets a spawn position at the animal's feet. It activates once when the camera's right edge comes within 80 pixels. On level 2, each `dirt_streams` tile object's bottom-left corner and dimensions define a slowing pool in world pixels. On `banks`, use the left edge as the horizontal center and the width as the display width. The renderer anchors `tree`, `hut`, `arch`, `lamp`, `log`, and `reeds` to the upper bank and repeats reeds along the lower bank. [swamp.js](src/scenes/swamp.js) draws the scenery using [the swamp artwork](public/assets/swamp/). See the [level 1 plan](LEVEL_1_PLAN.md) for details of the farm route.

The mill reuses the farm navigation layers. Each encounter has a string `worker` property (`axe`, `helmet`, `burned` or `crawler`). The `roadblocks` layer uses `timber` rectangles. [Sawmill.js](src/scenes/Sawmill.js) draws the `machines` rectangles (`belt`, `saw`, `steam` and `latch`). [ArenaBoss.js](src/scenes/ArenaBoss.js) reads each `supports` object's X and Y as the base of a post. The last 800 pixels of both later maps form the boss arena.

Game artwork lives in [public/assets](public/assets/). Some characters use a `sprite-sheet-alpha.png` and `manifest.json` pair. Others use sprite sheets with fixed frame sizes. See the [atlas guide](public/assets/generated/sprites/README.md) and [sprite sources](public/assets/sprites/README.md).

## Build and deploy

```sh
npm run build
npm run preview
```

The build goes into `dist/`. Open the URL printed by `preview` and check that maps and sprites load in the browser. A build can succeed even if a PNG or JSON path contains a typo.

The [GitHub Actions workflow](.github/workflows/deploy.yml) deploys `dist/` to GitHub Pages on pushes to `main` and on manual runs. The `base: './'` setting in [vite.config.js](vite.config.js) supports deployment under a subdirectory.

`package.json` currently has no test or lint scripts. See [AGENTS.md](AGENTS.md) for manual checks and instructions for agents.
