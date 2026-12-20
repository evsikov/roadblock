// Tiled rectangles use world coordinates. Y is always the actor's foot line.
export class FarmRoad {
  constructor(map, halfWidth) {
    const objects = name => map.layers.find(layer => layer.name === name).objects;
    this.sections = objects('road').slice().sort((a, b) => a.x - b.x);
    this.blocks = objects('roadblocks').map(block => {
      const anchor = block.properties?.find(p => p.name === 'anchor')?.value;
      if (!anchor) return block;
      // Extend past the playable edge so feet cannot slip along the exact boundary.
      const x = block.x + block.width / 2;
      const y = anchor === 'top' ? this.edge(x) - 8 : block.y;
      const bottom = anchor === 'bottom' ? this.edge(x, true) + 8 : block.y + block.height;
      return { ...block, y, height: bottom - y };
    });
    this.mud = objects('mud');
    this.encounters = objects('zones').filter(zone => zone.name === 'encounter');
    this.checkpoint = objects('zones').find(zone => zone.name === 'checkpoint');
    this.arena = objects('zones').find(zone => zone.name === 'arena');
    const track = objects('tracks')[0];
    this.track = track.polyline.map(p => ({ x: track.x + p.x, y: track.y + p.y }));

    // Expand the footprint once so movement and pathfinding can use a point.
    this.solids = [];
    for (const block of this.blocks) {
      const { name, x, y, width, height } = block;
      const add = (left, top, right, bottom) => this.solids.push({
        left: x + left * width - halfWidth, right: x + right * width + halfWidth,
        top: y + top * height, bottom: y + bottom * height,
      });
      if (['pickup', 'wagon', 'burning'].includes(name)) {
        // The back wheels sit closer to the camera than the hood.
        add(0, 0.26, 0.46, 1);
        add(0.46, 0, 1, 0.79);
      } else if (name === 'trailer') {
        add(0, 0, 0.8, 1);
        add(0.8, 0.38, 1, 0.72);
      } else {
        add(0, 0, 1, 1);
      }
    }
    this.buildNavigation();
  }

  edge(x, bottom = false) {
    const sections = this.sections;
    let i = 1;
    while (i < sections.length - 1 && x > sections[i].x) i++;
    const a = sections[i - 1];
    const b = sections[i];
    const t = Math.max(0, Math.min(1, (x - a.x) / (b.x - a.x)));
    return a.y + (b.y - a.y) * t + (bottom ? a.height + (b.height - a.height) * t : 0);
  }

  blocked(x, y) {
    return this.solids.some(r => x > r.left && x < r.right && y > r.top && y < r.bottom);
  }

  canSpawn(x, y) {
    return this.encounters.some(r => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height)
      && y >= this.edge(x) && y <= this.edge(x, true) && !this.blocked(x, y);
  }

  // Check each axis separately so that pushing diagonally slides along a fence.
  // Steps must be shorter than the thinnest rail, even during knockback.
  move(x, y, targetX, targetY, occupied) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(targetX - x), Math.abs(targetY - y)) / 6));
    const dx = (targetX - x) / steps;
    const dy = (targetY - y) / steps;
    for (let i = 0; i < steps; i++) {
      const nextX = x + dx;
      const edgeY = Math.max(this.edge(nextX), Math.min(y, this.edge(nextX, true)));
      if (!this.blocked(nextX, edgeY) && !occupied?.(nextX, edgeY)) {
        x = nextX;
        y = edgeY;
      }
      const nextY = Math.max(this.edge(x), Math.min(y + dy, this.edge(x, true)));
      if (!this.blocked(x, nextY) && !occupied?.(x, nextY)) y = nextY;
    }
    return { x, y };
  }

  // Clip a line of travel against the inflated rectangles. Touching a side is legal.
  clear(x, y, tx, ty) {
    // Both edges are linear between section markers. Check the bends so a
    // route around a wreck cannot take a shortcut along the grass.
    for (const section of this.sections) {
      if (section.x <= Math.min(x, tx) || section.x >= Math.max(x, tx)) continue;
      const depth = y + (ty - y) * (section.x - x) / (tx - x);
      if (depth < section.y || depth > section.y + section.height) return false;
    }
    for (const r of this.solids) {
      if (Math.max(x, tx) <= r.left || Math.min(x, tx) >= r.right ||
          Math.max(y, ty) <= r.top || Math.min(y, ty) >= r.bottom) continue;
      if (x === tx || y === ty) return false;
      const a = (r.left - x) / (tx - x);
      const b = (r.right - x) / (tx - x);
      const c = (r.top - y) / (ty - y);
      const d = (r.bottom - y) / (ty - y);
      if (Math.max(Math.min(a, b), Math.min(c, d)) < Math.min(Math.max(a, b), Math.max(c, d))) return false;
    }
    return true;
  }

  // Static visibility graph. Share one shortest-path table across all zombies.
  buildNavigation() {
    this.nodes = this.track.filter(p => !this.blocked(p.x, p.y));
    for (const r of this.solids) {
      for (const x of [r.left - 4, r.right + 4]) {
        for (const y of [r.top - 4, r.bottom + 4]) {
          if (y >= this.edge(x) && y <= this.edge(x, true) && !this.blocked(x, y)) this.nodes.push({ x, y });
        }
      }
    }
    this.distances = this.nodes.map(a => this.nodes.map(b =>
      this.clear(a.x, a.y, b.x, b.y) ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity));
    const n = this.nodes.length;
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < n; i++) {
        const row = this.distances[i];
        if (!Number.isFinite(row[k])) continue;
        for (let j = 0; j < n; j++) row[j] = Math.min(row[j], row[k] + this.distances[k][j]);
      }
    }
  }

  detour(x, y, tx, ty) {
    let best = Infinity;
    let next;
    const exits = [];
    this.nodes.forEach((p, i) => {
      if (this.clear(tx, ty, p.x, p.y)) exits.push({ i, distance: Math.hypot(tx - p.x, ty - p.y) });
    });
    this.nodes.forEach((p, i) => {
      const distance = Math.hypot(p.x - x, p.y - y);
      if (distance < 1 || !this.clear(x, y, p.x, p.y)) return;
      for (const exit of exits) {
        const cost = distance + this.distances[i][exit.i] + exit.distance;
        if (cost < best) {
          best = cost;
          next = p;
        }
      }
    });
    return next;
  }
}
