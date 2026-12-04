# Zombie emergence animation QA

- `side_emerge_dirt`: best-effort. The sequence reads as breaking through the ground and standing. The extractor flagged the intentionally tiny first pose (head and hands only).
- `side_emerge_corn`: pass. The zombie parts the corn and steps into a stable standing pose.
- `side_emerge_puddle`: pass. The zombie rises out of the mud and settles into a stable standing pose.

All three rows use the existing zombie base image and retain its clothing and proportions. The composed atlas and transparent GIF previews were generated with sprite-gen. `inspect` reported no errors; score: 99/100.
