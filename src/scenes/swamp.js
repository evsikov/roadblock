import { makeStrip } from './makeStrip.js';

export function loadSwamp(scene) {
  for (const name of ['forest', 'trail', 'tree', 'hut', 'arch', 'lamp', 'log', 'reeds']) {
    scene.load.image('swamp_' + name, 'assets/swamp/' + name + '.webp');
  }
}

function paintTrail(scene) {
  const image = scene.textures.get('swamp_trail').getSourceImage();
  const strip = makeStrip(image, 0, image.height, 1440, 440, 96);
  const ctx = strip.getContext('2d');
  const fade = ctx.createLinearGradient(0, 0, 0, 54);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(1, 'black');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, strip.width, strip.height);
  return strip;
}

// Clip the reflections to both banks in world coordinates, including across section seams.
function paintCrossings(scene, ctx, sectionX, startY) {
  const forest = scene.textures.get('swamp_forest').getSourceImage();
  for (const { x, width } of scene.crossings) {
    if (x + width + 20 < sectionX || x - 20 > sectionX + ctx.canvas.width) continue;
    const top = scene.getRoadPlayAreaTopAt(x + width / 2);
    const bottom = scene.getRoadPlayAreaBottomAt(x + width / 2);
    const sourceX = x % (forest.width - width - 48);
    ctx.save();
    ctx.translate(-sectionX, -startY);
    ctx.beginPath();
    for (let i = 0; i <= width; i++) {
      const px = x + i;
      const fringe = 12 + 6 * Math.sin(px / 13) + 3 * Math.sin(i);
      ctx.lineTo(px, scene.getRoadPlayAreaTopAt(px) - fringe);
    }
    for (let y = top; y < bottom; y += 2) {
      ctx.lineTo(x + width + 10 * Math.sin(y / 16) + 5 * Math.cos(y * 1.7), y);
    }
    for (let i = width; i >= 0; i--) {
      const px = x + i;
      const fringe = 9 + 5 * Math.cos(px / 11) + 3 * Math.sin(i);
      ctx.lineTo(px, scene.getRoadPlayAreaBottomAt(px) + fringe);
    }
    for (let y = bottom; y > top; y -= 2) {
      ctx.lineTo(x + 10 * Math.cos(y / 12) + 4 * Math.sin(y * 1.4), y);
    }
    ctx.closePath();
    ctx.strokeStyle = '#403c28';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.clip();
    ctx.globalAlpha = 0.85;
    for (let y = Math.floor(top) - 36; y < bottom + 36; y++) {
      const offset = 4 * Math.sin(y * 1.2) + 3 * Math.cos(y * 0.4);
      const row = 405 + (y - top + 36) * 186 / (bottom - top + 72);
      ctx.drawImage(forest, sourceX + 20 + offset, row, width + 36, 1, x - 18, y, width + 36, 1);
    }
    ctx.fillStyle = 'rgba(25, 50, 37, 0.44)';
    ctx.fillRect(x - 18, top - 36, width + 36, bottom - top + 72);
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(10, 21, 17, 0.65)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(139, 213, 173, 0.33)';
    for (let i = 0; i < 80; i++) {
      const px = x + (i * 73) % width;
      const py = top + (i * 47) % Math.round(bottom - top);
      ctx.fillRect(px, Math.round(py), 3 + i % 17, 1);
    }
    ctx.restore();
  }
}

function drawTrail(scene) {
  const objects = [];
  let strip;
  const startY = 250;
  for (let x = 0; x < scene.levelWidth; x += 1440) {
    const key = 'swamp_section_' + x;
    if (!scene.textures.exists(key)) {
      strip ??= paintTrail(scene);
      const width = Math.min(1440, scene.levelWidth - x);
      const texture = scene.textures.createCanvas(key, width, scene.screenHeight - startY);
      const ctx = texture.context;
      // The mud runs from row 108 to 300. Keep both banks at a fixed scale.
      for (let i = 0; i < width; i++) {
        const top = Math.round(scene.getRoadPlayAreaTopAt(x + i)) - startY;
        const bottom = Math.round(scene.getRoadPlayAreaBottomAt(x + i)) - startY;
        ctx.drawImage(strip, i, 0, 1, 108, i, top - 108, 1, 108);
        ctx.drawImage(strip, i, 108, 1, 192, i, top, 1, bottom - top);
        ctx.drawImage(strip, i, 300, 1, 140, i, bottom, 1, 95);
      }
      paintCrossings(scene, ctx, x, startY);
      texture.refresh();
    }
    objects.push(scene.add.image(x, startY, key).setOrigin(0).setDepth(-10));
  }
  scene.registerParallaxLayer({
    id: 'road', digit: '0', name: 'Marsh trail', color: 0xff6666, scrollFactor: 1, objects,
  });
}

function createPool(scene, variant) {
  const key = 'swamp_pool_' + variant;
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, 180, 52);
  const ctx = texture.context;
  ctx.beginPath();
  for (let i = 0; i < 96; i++) {
    const a = i * Math.PI / 48;
    const r = 0.91 + 0.06 * Math.sin((6 + variant) * a + variant) + 0.03 * Math.cos(23 * a);
    ctx.lineTo(90 + Math.cos(a) * 87 * r, 26 + Math.sin(a) * 23 * r);
  }
  ctx.closePath();
  ctx.strokeStyle = '#584b38';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.clip();
  const forest = scene.textures.get('swamp_forest').getSourceImage();
  ctx.drawImage(forest, 230 + variant * 305, 405, 270, 125, 0, 0, 180, 52);
  ctx.fillStyle = 'rgba(17, 26, 29, 0.42)';
  ctx.fillRect(0, 0, 180, 52);
  ctx.strokeStyle = '#0b1114';
  ctx.stroke();
  texture.refresh();
}

export function drawSwamp(scene) {
  const forest = scene.add.image(0, 0, 'swamp_forest').setOrigin(0)
    .setDisplaySize(1800, 480).setScrollFactor(0.125).setDepth(-100);
  scene.registerParallaxLayer({
    id: 'woodland', digit: '4', name: 'Flooded forest', color: 0x80b5ff,
    scrollFactor: 0.125, objects: [forest],
  });

  const objects = [];
  for (const [i, x] of [825, 1160, 2090, 2450, 3200, 4120, 4590, 5180, 5830].entries()) {
    const tree = scene.add.image(x, 329, 'swamp_tree').setOrigin(0.5, 1)
      .setScale(0.4 + (i % 3) * 0.09).setTint(0x548687).setFlipX(i % 2 === 0)
      .setDepth(-80).setScrollFactor(0.66);
    objects.push(tree);
  }
  for (let i = 1; i <= 105; i++) {
    const light = scene.add.circle(i * 58 + 28 * Math.sin(i), 233 + 75 * Math.cos(i * 13), 1.4, 0xffed86)
      .setScrollFactor(0.66).setDepth(-70);
    scene.tweens.add({
      targets: light, alpha: 0.04, y: light.y - 16, x: light.x + 12,
      duration: 1150 + i % 9 * 230, ease: 'Sine.easeInOut', yoyo: true, repeat: -1,
    });
    objects.push(light);
  }
  scene.registerParallaxLayer({
    id: 'field', digit: '9', name: 'Cypresses and fireflies', color: 0x7dff7d,
    scrollFactor: 0.66, objects,
  });

  drawTrail(scene);
  for (let i = 0; i < 4; i++) createPool(scene, i);
  for (const { name, x, width, id } of scene.mapData.layers.find(l => l.name === 'banks').objects) {
    const y = scene.getRoadPlayAreaTopAt(x);
    const prop = scene.add.image(x, y - 6, 'swamp_' + name).setOrigin(0.5, 1)
      .setFlipX(id % 2 === 0).setDepth(name === 'tree' ? -9 : -7);
    prop.setScale(width / prop.width);
    scene.addRoadProp(prop);
    if (name === 'reeds') {
      const reeds = scene.add.image(x + 75, scene.getRoadPlayAreaBottomAt(x + 75) + 55, 'swamp_reeds')
        .setOrigin(0.5, 1).setFlipX(id % 2 !== 0).setScale(0.13).setDepth(-6);
      scene.addRoadProp(reeds);
    }
  }
}
