// Project a tree of this height once, then scale the result with each tree.
const TREE_HEIGHT = 320;
const LEFT = TREE_HEIGHT * 0.49;
const DOWN = TREE_HEIGHT * 0.61;
const BLUR = 3;
const PADDING = BLUR * 4;
const MOON_TURN = 12 * Math.PI / 180;

export function createTreeShadow(scene, tree) {
  const key = tree.texture.key + (tree.flipX ? '_shadow_flipped' : '_shadow');
  const width = TREE_HEIGHT * tree.width / tree.height;
  const rootX = PADDING + LEFT + width / 2;

  if (!scene.textures.exists(key)) {
    const mask = document.createElement('canvas');
    mask.width = Math.ceil(width + LEFT + 2 * PADDING);
    mask.height = Math.ceil(DOWN + 2 * PADDING);
    const ctx = mask.getContext('2d');

    // Mirror the branches before projection so the moonlight always falls
    // in the same direction. The bottom centre stays fixed at the roots.
    ctx.setTransform(tree.flipX ? -1 : 1, 0, LEFT / TREE_HEIGHT, -DOWN / TREE_HEIGHT,
      rootX - LEFT, PADDING + DOWN);
    ctx.drawImage(tree.texture.getSourceImage(), -width / 2, 0, width, TREE_HEIGHT);
    ctx.resetTransform();

    const fade = ctx.createLinearGradient(0, PADDING, 0, PADDING + DOWN);
    fade.addColorStop(0, 'rgba(3, 8, 19, 0.58)');
    fade.addColorStop(0.32, 'rgba(3, 8, 19, 0.42)');
    fade.addColorStop(0.8, 'rgba(3, 8, 19, 0.29)');
    fade.addColorStop(1, 'rgba(3, 8, 19, 0.16)');
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, mask.width, mask.height);

    const texture = scene.textures.createCanvas(key, mask.width, mask.height);
    texture.context.filter = 'blur(' + BLUR + 'px)';
    texture.context.drawImage(mask, 0, 0);
    texture.refresh();
  }

  const shadow = scene.add.image(tree.x, tree.y, key);
  // Batching different shadow textures can leave flickering triangular gaps
  // in rotated shadows near the viewport edge on some WebGL renderers.
  shadow.setRenderNodeRole('BatchHandler', 'BatchHandlerQuadSingle');
  return shadow.setOrigin(rootX / shadow.width, PADDING / shadow.height)
    .setScale(tree.displayHeight / TREE_HEIGHT)
    .setDepth(-2);
}

export function animateTrees(pairs, progress, seconds) {
  const turn = -MOON_TURN * progress;
  const length = (1 - 0.15 * progress) / TREE_HEIGHT;
  for (const { tree, shadow } of pairs) {
    // A broad gust travels down the road, with a smaller, faster ripple.
    const sway = 0.009 * Math.sin(seconds * 1.5 - tree.x * 0.004)
      + 0.003 * Math.sin(seconds * 3.4 - tree.x * 0.013);
    tree.setRotation(sway);
    // Both origins are at the roots. A rightward sway moves the crown
    // and its projection in the same direction on opposite sides of them.
    shadow.setRotation(turn - sway).setScale(tree.displayHeight * length);
  }
}
