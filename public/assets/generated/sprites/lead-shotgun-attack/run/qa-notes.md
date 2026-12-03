# Shotgun attack

- `side_attack`: pass. Five frames at 10 fps show ready aim, shoulder brace, firing recoil, recovery, and return to ready aim.
- `sprite-inspect.report.json`: passed with 5/5 frames, no errors or warnings.
- Reviewed `qa/side_attack-contact.png`; the shotgun stays aligned with both hands and the heavier recoil reads clearly.
- Runtime plays this as a one-shot and fires on the recoil frame. Left-facing play uses horizontal mirroring.
