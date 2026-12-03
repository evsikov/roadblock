# Sprite credits

`blackthorne_hero.png` is a transparent, nine-frame extraction from the user-provided `hero_shoots.png` sheet.

- Frames 0–5: rifle walk cycle
- Frame 6: ready pose
- Frame 7: firing pose
- Frame 8: recovery pose
- Frame size: 40 × 52 pixels

The source sheet identifies the sprites as Kyle Blackthorne from *Blackthorne* (SNES) and credits the rip to Cyrus Annihilator, with thanks to Jeffrey.

`zombie_attack2.png`, `zombie_attack3.png`, `zombie_jump.png`, `zombie_hurt.png`, and `zombie_dead.png` are transparent strips extracted from the user-provided `zombie.jpg`. Their frame size is 56 × 60 pixels. The sheet has no dedicated walk row, so the first three forward-moving poses from Attack 3 are used for the shamble loop.

`../generated/sprites/zombie/sprite-sheet-alpha.png` is the semi-realistic zombie atlas used by the game for idle, shamble, attack, hurt, and death animations. It follows the original zombie design and matches the heroine's 104-pixel visible height. Left-facing movement reuses the side-view walk cycle with horizontal mirroring.

Each heroine weapon atlas in `../generated/sprites/lead-*-fall-prone/run/` now includes a weapon-specific death row alongside its fall and recovery states. The game plays the death row matching her equipped weapon.
