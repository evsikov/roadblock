// Blend the two ends of a painted strip once, before repeating it in world space.
export function makeStrip(image, sourceY, sourceHeight, width, height, overlap) {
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
