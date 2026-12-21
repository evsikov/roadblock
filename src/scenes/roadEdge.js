export function roadEdge(sections, x, bottom = false) {
  let i = 1;
  while (i < sections.length - 1 && x > sections[i].x) i++;
  const a = sections[i - 1];
  const b = sections[i];
  const t = Math.max(0, Math.min(1, (x - a.x) / (b.x - a.x)));
  return a.y + (b.y - a.y) * t + (bottom ? a.height + (b.height - a.height) * t : 0);
}
