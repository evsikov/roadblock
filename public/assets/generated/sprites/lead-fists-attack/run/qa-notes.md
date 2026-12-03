# Fist attack

- `side_attack`: pass. Five frames at 10 fps show guard, wind-up, extended punch, follow-through, and return to guard.
- `sprite-inspect.report.json`: passed with 5/5 frames, no errors or warnings.
- Reviewed `qa/side_attack-contact.png`; the striking arm and torso rotation read clearly, with feet on a consistent ground line.
- Runtime plays this as a one-shot and applies the melee hit on the strike frame. Left-facing play uses horizontal mirroring.
