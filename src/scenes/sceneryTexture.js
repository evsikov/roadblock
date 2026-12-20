// Filter each atlas frame separately so neighboring artwork cannot bleed in.
function resizeFrame(source, frame, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
    0, 0, width, height);
  return canvas;
}

// Sampling full-resolution art at a fraction of its size makes fine detail
// flicker as the camera moves. Cache a filtered copy near the display size.
export function prefilterScenery(image, sizeStep) {
  const { scene, texture, frame, displayWidth, displayHeight } = image;
  const width = Math.max(1, Math.round(displayWidth / sizeStep) * sizeStep);
  const height = Math.max(1, Math.round(displayHeight / sizeStep) * sizeStep);
  const key = `scenery_${texture.key}_${frame.name}_${width}x${height}`;
  if (!scene.textures.exists(key)) {
    const color = resizeFrame(frame.source.image, frame, width, height);
    const normal = texture.dataSource[frame.sourceIndex]?.image;
    scene.textures.addImage(key, color, normal && resizeFrame(normal, frame, width, height));
  }
  image.setTexture(key).setDisplaySize(displayWidth, displayHeight);
}
