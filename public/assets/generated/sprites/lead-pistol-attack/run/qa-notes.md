# Pistol attack

- `side_attack`: pass. Five frames at 10 fps show ready aim, brace, firing recoil, recovery, and return to ready aim.
- `sprite-inspect.report.json`: passed with 5/5 frames, no errors or warnings.
- Reviewed `qa/side_attack-contact.png`; the pistol remains readable in both hands and the recoil pose is distinct.
- Runtime plays this as a one-shot and fires on the recoil frame. Left-facing play uses horizontal mirroring.
