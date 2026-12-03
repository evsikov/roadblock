# Lead character sprite sets

These are GPT image-row sprite sets built from the approved full-body character reference in `../../sprites/lead-base.png`.

| Weapon | Atlas | Preview | States |
|---|---|---|---|
| Fists | `lead-fists/sprite-sheet-alpha.png` | `lead-fists/qa/all-contact.png` | `side_idle`, `side_walk` |
| Pistol | `lead-pistol/sprite-sheet-alpha.png` | `lead-pistol/qa/all-contact.png` | `side_idle`, `side_walk` |
| Shotgun | `lead-shotgun/sprite-sheet-alpha.png` | `lead-shotgun/qa/all-contact.png` | `side_idle`, `side_walk` |

Each set includes its `manifest.json` with the exact frame rectangles, a transparent atlas, extracted frames, GIF previews, source rows, and generation reports. Cells are 192×128 px; the figure content is fitted to about 104 px tall. The left-facing set is declared as a runtime mirror of the right-facing side view.

See each run's `qa-notes.md` for motion review and remaining caveats.
