import { Math as PM } from 'phaser';

// The actor's ground track is independent of sprite elevation. Lock the target
// at takeoff, so stepping out of the lane also works against a leap.
export function launch(scene, actor) {
  const boss = actor.isBoss;
  const dx = scene.player.x - actor.x;
  const direction = Math.sign(dx) || (actor.facingRight ? 1 : -1);
  const reach = PM.Clamp(Math.abs(dx), boss ? 90 : 52, boss ? 300 : 180);
  const margin = actor.visualHalfWidth;
  actor.state = 'jump';
  actor.clearTint();
  actor.setFlipX(direction < 0);
  actor.jumpBaseY = actor.y;
  actor.leap = {
    fromX: actor.x,
    fromY: actor.y,
    toX: PM.Clamp(actor.x + direction * reach * 2,
      (boss ? scene.farmRoad.arena.x : 0) + margin, scene.levelWidth - margin),
    toY: scene.player.y + scene.playerBodyHeight / 2 - actor.visualHalfHeight,
    elapsed: 0,
    duration: boss ? 730 : 560,
    height: boss ? 88 : 76,
    resolved: false,
  };
}

export function advanceLeap(scene, actor, delta) {
  const leap = actor.leap;
  leap.elapsed += delta;
  const t = Math.min(1, leap.elapsed / leap.duration);
  actor.x = PM.Linear(leap.fromX, leap.toX, t);
  actor.jumpBaseY = PM.Clamp(PM.Linear(leap.fromY, leap.toY, Math.min(1, t * 2)),
    scene.getRoadPlayAreaTopAt(actor.x) - actor.visualHalfHeight,
    scene.getRoadPlayAreaBottomAt(actor.x) - actor.visualHalfHeight);
  actor.y = actor.jumpBaseY - ((leap.impactHeight ?? 0) + 4 * leap.height * t) * (1 - t);
  const lane = actor.jumpBaseY + actor.visualHalfHeight;
  actor.setDepth(lane + 1);
  const playerFoot = scene.player.y + scene.playerBodyHeight / 2;
  const inReach = Math.abs(actor.x - scene.player.x) <= (actor.isBoss ? 64 : 38)
    && Math.abs(lane - playerFoot) <= (actor.isBoss ? 38 : 28);
  if (!leap.resolved && t >= 0.32 && t <= 0.8 && inReach) {
    leap.resolved = true;
    scene.resolveLeapContact(actor);
  }
  return t;
}

// Restart the remaining arc at the point of impact, even on a late kick.
export function deflectLeap(scene, actor) {
  const leap = actor.leap;
  const direction = Math.sign(actor.x - scene.player.x) || (actor.flipX ? -1 : 1);
  const margin = actor.visualHalfWidth;
  const left = (actor.isBoss ? scene.farmRoad.arena.x : 0) + margin;
  const height = actor.jumpBaseY - actor.y;
  leap.fromX = actor.x;
  leap.fromY = actor.jumpBaseY;
  leap.toX = PM.Clamp(actor.x + direction * (actor.isBoss ? 150 : 185), left, scene.levelWidth - margin);
  leap.elapsed = 0;
  leap.duration = actor.isBoss ? 380 : 330;
  leap.resolved = true;
  leap.impactHeight = height;
  leap.height = 24;
}

export function stallionPose(horse, frame) {
  if (frame === null) {
    horse.setTexture('zombie_horse').setScale(horse.baseScale).setOrigin(0.5);
  } else {
    // All four poses share a hoof baseline at y=198 in a 224x208 cell.
    horse.setTexture('stallion_leap', frame).setScale(1).setOrigin(0.5, (198 - horse.visualHalfHeight) / 208);
  }
}
