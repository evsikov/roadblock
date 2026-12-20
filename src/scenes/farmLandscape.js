// Blend the two ends of a painted strip once, before repeating it in world space.
function makeStrip(image, sourceY, sourceHeight, width, height, overlap) {
  const strip = document.createElement('canvas');
  strip.width = width + overlap;
  strip.height = height;
  const ctx = strip.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, sourceY, image.width, sourceHeight, 0, 0, strip.width, height);
  const fade = ctx.createLinearGradient(0, 0, strip.width, 0);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(overlap / strip.width, 'black');
  fade.addColorStop(width / strip.width, 'black');
  fade.addColorStop(1, 'transparent');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, strip.width, height);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(strip, width, 0, overlap, height, 0, 0, overlap, height);
  ctx.globalCompositeOperation = 'source-over';
  return strip;
}

function addWoodland(scene, { sourceY, sourceHeight, width, height, bottom, depth, ...layer }) {
  const key = 'farm_' + layer.id;
  if (!scene.textures.exists(key)) {
    const image = scene.textures.get('farm_treeline').getSourceImage();
    const strip = makeStrip(image, sourceY, sourceHeight, width, height, 64);
    const texture = scene.textures.createCanvas(key, width, height);
    texture.context.drawImage(strip, 0, 0);
    texture.refresh();
  }
  const objects = [];
  const end = scene.screenWidth + (scene.levelWidth - scene.screenWidth) * layer.scrollFactor;
  for (let x = 0; x < end; x += width) {
    objects.push(scene.add.image(x, bottom, key).setOrigin(0, 1)
      .setScrollFactor(layer.scrollFactor).setDepth(depth));
  }
  scene.registerParallaxLayer({ ...layer, objects });
}

const TILE_WIDTH = 1024;
const GROUND_TOP = 320;

function paintLane(scene) {
  const image = scene.textures.get('farm_lane').getSourceImage();
  const strip = makeStrip(image, 0, image.height, TILE_WIDTH, 362, 62);
  const ctx = strip.getContext('2d');
  // Fade the distant plants into the moving hedge. Keep the centre clear.
  const shade = ctx.createLinearGradient(0, 0, 0, strip.height);
  shade.addColorStop(0, 'rgba(7, 16, 33, 0.6)');
  shade.addColorStop(0.35, 'rgba(17, 26, 48, 0.08)');
  shade.addColorStop(0.7, 'transparent');
  shade.addColorStop(1, 'rgba(5, 11, 24, 0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, TILE_WIDTH, strip.height);
  const fade = ctx.createLinearGradient(0, 0, 0, 42);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(1, 'black');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, TILE_WIDTH, strip.height);
  return strip;
}

export function drawFarmLandscape(scene) {
  addWoodland(scene, {
    id: 'woodland', digit: '4', name: 'Distant forest', color: 0x80b5ff, scrollFactor: 0.45,
    sourceY: 76, sourceHeight: 316, width: 850, height: 145, bottom: 375, depth: -94,
  });
  addWoodland(scene, {
    id: 'field', digit: '9', name: 'Brush', color: 0x7dff7d, scrollFactor: 0.8,
    sourceY: 588, sourceHeight: 252, width: 740, height: 104, bottom: 393, depth: -92,
  });

  const objects = [];
  let strip;
  // Bake a column for every world pixel. Only the terrain between the two
  // painted gravel lines (rows 96 and 292) stretches with the playable lane.
  for (let x = 0; x < scene.levelWidth; x += TILE_WIDTH) {
    const key = 'farm_ground_' + x;
    if (!scene.textures.exists(key)) {
      strip ??= paintLane(scene);
      const width = Math.min(TILE_WIDTH, scene.levelWidth - x);
      const texture = scene.textures.createCanvas(key, width, scene.screenHeight - GROUND_TOP);
      const ctx = texture.context;
      for (let i = 0; i < width; i++) {
        const top = Math.round(scene.farmRoad.edge(x + i)) - GROUND_TOP;
        const bottom = Math.round(scene.farmRoad.edge(x + i, true)) - GROUND_TOP;
        const shoulder = Math.min(top, 108);
        ctx.drawImage(strip, i, 0, 1, 96, i, top - shoulder, 1, shoulder);
        ctx.drawImage(strip, i, 96, 1, 196, i, top, 1, bottom - top);
        ctx.drawImage(strip, i, 292, 1, 70, i, bottom, 1, 40);
      }
      texture.refresh();
    }
    objects.push(scene.add.image(x, GROUND_TOP, key).setOrigin(0).setDepth(-10));
  }
  scene.registerParallaxLayer({
    id: 'road', digit: '0', name: 'Road and shoulder', color: 0xff6666, scrollFactor: 1,
    objects, diagnosticTopObject: objects[0],
  });
}
