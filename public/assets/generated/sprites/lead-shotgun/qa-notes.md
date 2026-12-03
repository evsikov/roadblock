# QA notes — lead-shotgun

- `side_walk`: **experimental**. Six extracted frames at 8 fps show alternating steps while holding the shotgun in both hands; the contact sheet is readable. Humanoid locomotion is experimental in the image-row workflow.
- `side_idle`: **best-effort**. Four frames at 4 fps include a small head glance and shoulder movement while holding the shotgun. Automated motion presence remains below its 0.010 threshold (0.0046), so this is not a QA pass despite being visible in the preview.
- Direction: `side` faces right; `left` is declared as a runtime mirror. Reverse the walk frame order when playing the mirrored cycle so the gait phase follows leftward travel.
- Extraction completed without chroma or frame errors. Atlas dimensions and state rectangles are in `manifest.json`.
- The run has not been manually curated (`curation_applied: false`).
