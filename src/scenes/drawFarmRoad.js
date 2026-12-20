const frames = {
  fence: [9, 222, 607, 217],
  hay: [671, 133, 558, 396],
  trailer: [8, 747, 611, 369],
  posts: [810, 684, 276, 559],
};

const wrecks = {
  burning: 'car_wreck_red',
  pickup: 'car_wreck_pickup',
  wagon: 'car_wreck_wagon',
};

export function drawFarmRoad(scene, road) {
  const props = [];
  const atlas = scene.textures.get('farm_checkpoint');
  for (const [name, rect] of Object.entries(frames)) {
    if (!atlas.has(name)) atlas.add(name, 0, ...rect);
  }

  const register = object => scene.addToParallaxLayer('road', object);
  drawRuts(scene, road.track, register);

  for (const { x, y, width, height } of road.mud) {
    const puddle = scene.add.image(x + width / 2, y + height / 2, 'mud_puddle')
      .setDisplaySize(width, height).setFlipX(x % 3 === 0).setDepth(-4);
    puddle.hitWidth = width;
    puddle.hitHeight = height;
    puddle.footY = y + height;
    scene.pits.push(puddle);
    scene.addRoadProp(puddle);
  }

  for (const { name, x, y, width, height } of road.blocks) {
    const columns = name === 'fence' ? Math.ceil(width / 110) : 1;
    const rows = name === 'posts' ? Math.ceil(height / 24) : 1;
    const w = width / columns;
    const h = height / rows;
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        const cx = x + w * (i + 0.5);
        const bottom = y + h * (j + 1);
        const shadow = scene.add.ellipse(cx, bottom - h * 0.34, w * 1.03, h * 0.84, 0x160f0c, 0.55)
          .setDepth(-3);
        register(shadow);
        const sprite = wrecks[name]
          ? scene.add.image(cx, bottom, wrecks[name])
          : scene.add.image(cx, bottom, 'farm_checkpoint', name);
        const artHeight = name === 'posts' ? w * 1.58 : w * sprite.height / sprite.width;
        sprite.setDisplaySize(w, artHeight).setDepth(bottom);
        sprite.y = bottom - artHeight / 2;
        sprite.footY = bottom;
        props.push(sprite);
        if (name === 'fence' || name === 'hay') sprite.setFlipX((i + x) % 3 === 1);
        scene.addRoadProp(sprite, 1);
        if (name === 'burning') scene.addBurningCarEffect(sprite);
      }
    }
  }
  // All props must exist before casting shadows, regardless of Tiled order.
  for (const { car, shadows } of scene.burningCars) {
    for (const prop of props) {
      if (prop === car) continue;
      const dx = prop.x - car.x;
      const dy = prop.footY - car.y;
      const strength = 1 - Math.hypot(dx, dy) / 240;
      if (strength <= 0) continue;
      const shadow = scene.add.ellipse(prop.x, prop.footY, prop.displayHeight * 1.6 * strength,
        Math.min(16, prop.displayWidth * 0.4), 0x170e19, 0.18)
        .setOrigin(0.1, 0.5).setRotation(Math.atan2(dy, dx)).setDepth(-3);
      register(shadow);
      shadows.push(shadow);
    }
  }
  return props;
}

// Two worn tire grooves with short tread marks. Paint a pair of chevrons
// where the track turns sharply, including both bends of the switchback.
function drawRuts(scene, points, register) {
  const strokes = scene.add.graphics().setDepth(-5);
  register(strokes);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const dx = (b.x - a.x) / length;
    const dy = (b.y - a.y) / length;
    const point = (s, t) => ({ x: a.x + dx * s - dy * t, y: a.y + dy * s + dx * t });
    for (const side of [-10, 10]) {
      strokes.lineStyle(8, 0x281e1b, 0.10).strokePoints([point(0, side), point(length, side)]);
      strokes.lineStyle(5, 0x201610, 0.15).strokePoints([point(0, side), point(length, side)]);
      for (let s = 4; s < length; s += 9) {
        const wear = 0.5 + 0.3 * Math.sin(s / 31 + i) + 0.2 * Math.sin(s + side);
        strokes.lineStyle(2, 0x170f0b, 0.4 * wear)
          .strokePoints([point(s, side - 2), point(s + 2, side + 2)]);
        strokes.lineStyle(1, 0xe9c99c, 0.23 * wear)
          .strokePoints([point(s - 3, side + 3), point(s + 4, side + 3)]);
      }
    }
    if (dx < 0 || Math.abs(dy) > 0.6) {
      for (const s of [length / 2 - 4, length / 2 + 4]) {
        strokes.lineStyle(3, 0xffdf98, 0.84).strokePoints([point(s - 3, -6), point(s + 2, 0), point(s - 3, 6)]);
      }
    }
  }
}
