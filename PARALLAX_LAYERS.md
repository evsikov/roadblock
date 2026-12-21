# Parallax layers

The table lists the layers from nearest to farthest. Press `M` during play to open or close the diagnostics overlay. Each colored outline runs from the top of a layer to the bottom of the screen. Its label shows the layer number, name, and status. The top of the outline for layer `0` marks the start of the shoulder texture.

Press a layer's number to toggle its visibility. Keys `1`–`3` still select weapons.

Shadows are on by default. Press `B` to toggle shadows cast by characters, trees, and the barrier beside the burning car. Moonlight and the shading around tree roots remain visible.

| Key | Layer | Scroll factor | Contents |
| --- | --- | ---: | --- |
| `0` | Road and shoulder | `1.00` | Road surface, shoulders, roadside trees and their shadows, corn, grass, weeds, and other roadside plants |
| `9` | Brush | `0.80` | Dense vegetation beyond the upper shoulder on level 1 |
| `9` | Cypresses and fireflies | `0.66` | Midground trees and drifting lights on level 2 |
| `4` | Distant forest | `0.45` | Hazy woodland behind the brush on level 1 |
| `8` | Mountains and castle | `0.18` | Panoramic view of the cliffs and castle on level 1 |
| `4` | Flooded forest | `0.125` | Level 2 panorama with submerged trees and reflections |
| `4` | Sawmill | `0.10` | Mill buildings, mountain skyline and crane on level 3 |
| `7` | Clouds | `0.00` | Clouds drift slowly across the screen independently of the camera |
| `6` | Moon | `0.00` | Moves up and left as the player advances on the farm |
| `5` | Starry sky | `0.00` | Fixed on the screen |

Level 2 uses only keys `4`, `9`, and `0`. Layer `0` includes the marsh trail, both banks, flooded crossings, pools and landmarks.

Level 3 uses keys `4` and `0`. Layer `0` includes the decking, signs, timber, support posts and machinery. Hiding a layer leaves collisions and damage active.

On level 1, the road and both shoulders share the same texture, `farm_lane.png`. The upper and lower edges of the road follow the `road` layer in Tiled. The distant forest and brush use separate strips from `farm_treeline.png`.

On the farm, the moon tracks the farthest point the player has reached. Backtracking and camera movement leave it in place. Over the full route, tree shadows turn 12° and shorten by 15%. The wind gently sways the treetops and their shadows even when the player stands still. Shadows from the barrier beside the burning car flicker with the flames. Pausing the game freezes these effects.

[treeShadow.js](src/scenes/treeShadow.js) creates a soft shadow texture once for each tree species and its mirror image. Wind and moon movement change the angle and scale of each shadow around the roots. The game reuses the cached textures when the player returns to the farm.
