# Zombie sprite QA

- `side_idle`: pass — four distinct subtle poses, stable feet and scale.
- `side_walk`: experimental — six distinct frames and visible shamble motion; sprite-gen motion inspection confirms no duplicate frames and a stable bottom edge, but foot contact is unverified without a declared single-foot ROI.
- `side_attack`: pass — readable reach and recovery, returns to the idle pose.
- Attack contact is assigned to frame 4 (zero-based frame index 3), where both hands reach full extension.
- `side_hurt`: pass — clear recoil and recovery, returns to the idle pose.
- `side_death`: pass — a readable stagger, collapse, and motionless final pose.
- Left-facing movement is runtime-mirrored from the side-view rows, as recorded in `sprite-request.json`.
- Extraction, atlas composition, and sprite inspection report no errors or warnings; score is 100/100.
