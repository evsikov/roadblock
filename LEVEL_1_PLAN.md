# Level 1 · The abandoned checkpoint

Keep the 8,800 px journey through the cornfields. Give the player a reason to look ahead, cross the road, and briefly head left before reaching the Undead Stallion. The central encounter should fit in one camera view so the player can see where the detour leads.

## Route

Positions are proposed world X coordinates in pixels. Upper means toward the cornfield, lower means toward the camera. The player can move freely between obstacles.

| X | Landmark | What the player does |
| --- | --- | --- |
| 0–800 | Farm approach | Start on clear dirt. See smoke and a line of wheel ruts leading toward the lower edge. |
| 800–1,800 | Burning wreck | Keep the burning car near 1,240. Close the upper shoulder with the wreck and broken fencing. Pass below the flames, then fight the first zombies in open space. |
| 1,800–3,200 | Spilled load | A pickup and spilled bales block the lower road near 2,200. Cross up, then choose between a short muddy track and a longer dry bend around a central pile. Both paths lead to the upper entrance of the checkpoint. |
| 3,200–4,800 | Abandoned checkpoint | Enter at the top, turn down at the far end of the first fence, double back left, then turn down again and exit right. Put a small encounter in the clearing beyond the exit. |
| 4,800–6,200 | Overturned trailer | Give the player space to fight before a trailer across the lower road sends them up. Telegraph zombies emerging from the corn beyond the turn. |
| 6,200–7,600 | Last barricade | Stagger two wrecks and low barriers. Move down around the first, then up around the second. Leave a clear stretch before the arena. |
| 7,600–8,800 | Stallion clearing | Move the wrecks near 7,640 and 8,440 back into the previous section. Keep the arena free of solid props, mud, and new zombie spawns. Widen the visible road for dodging and keep the forest exit after the boss. |

## The checkpoint

Build the switchback around X 3,680–4,320, where the road is widest. This is a view from above. Each `#` represents solid low fencing or a barricade. The end caps meet the road edges so neither shoulder bypasses the turn.

```text
                  cornfield
        ───────────────────────────────
  in →    → → → → → → → → → → → ↓  ##
        #####################   ↓  ##
        ##   ↓ ← ← ← ← ← ← ← ← ←   ##
        ##   ↓   ####################
        ##   → → → → → → → → → → → →    out
        ───────────────────────────────
                  near verge
```

Aim for about 250–300 px of leftward travel, roughly 1.5 seconds at walking speed. Keep each turning bay at least 144 px wide so the player's 64 px collision span has room to turn. Start with three 56 px deep paths and two 12 px fence bases, requiring 192 px of visible depth. Use low rails, pale broken ends and continuous tire marks so the player can see the second turn before committing to the first. Keep both turns dry and free of ambushes.

## Build order

1. **Block out the route in Tiled.** Add a Level 1 obstacle layer and rectangles for safe turns, encounters and the arena in `public/assets/maps/level1.json`. Reposition existing cars and mud. Leave the top nine tile rows empty. Use simple colored footprints for the first playable pass.
2. **Make the drawn road and movement limits agree.** In `src/scenes/GameScene.js`, the scene draws the road and computes its edges. Near X 4,000 the lower limit reaches about Y 644 on a 600 px screen. Keep the checkpoint floor around Y 380–580, blend into the existing road on both sides, and use the same edges for rendering, movement and obstacle placement. Anchor barriers to the appropriate edge so a bend cannot open a shortcut.
3. **Make collisions match the artwork.** Use narrow rectangles along fence bases and several adjoining rectangles for irregular wrecks or spilled bales. Check the actor's feet against these shapes and sort art by its ground contact point. Use the same shapes for player movement, zombie movement and spawn checks. Give zombies waypoints at the two turns when a fence blocks direct pursuit.
4. **Control randomness.** Exclude turns, required gaps and the arena from random puddles and zombie emergence, including spawns behind the player. Keep variation in the open stretches. Restrict the Stallion's pursuit and charges to the clearing so retreating cannot draw it through the barricades. Its current proximity trigger can activate around X 7,784.
5. **Finish the art after the route plays well.** Reuse the three wreck variants, fire, corn and mud. Generate modular broken fence rails and end posts, a tipped farm trailer, loose hay bales, and rut decals in the existing moonlit perspective. Give the player clear sight of their feet behind each fence. Use the same rut pattern at every required turn.

## Playtest criteria

- Holding right from any starting depth stops before the boss. Hugging either road edge cannot skip the checkpoint. A successful crossing requires a deliberate left turn.
- The route works in both directions. Diagonal movement and knockback cannot trap the player in corners or push them through a fence.
- At 800 × 600, the player can see each opening before reaching the obstacle. No path takes the player's feet offscreen.
- Across several restarts, the dry path stays open, zombies can navigate the checkpoint, and a player using only fists can clear each encounter.
- The Stallion can charge and the player can dodge across the clearing. Defeating it still opens the way to Level 2.
