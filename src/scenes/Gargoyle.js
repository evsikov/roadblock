import * as Phaser from 'phaser';

// Keep the chest steady as the wingtips change the silhouette of each cell.
const CHEST = [[88, 102], [88, 102], [91, 83], [93, 112], [99, 105], [97, 98]];
const WINGBEAT = [0, 1, 2, 1];
const HOVER_HEIGHT = 248;
const DIVE_MS = 920;
const HEALTH = 36;
// Fixed hit counts, including counters during a perfect dodge.
const DAMAGE = { fists: 2, gun: 5, shotgun: 10 };
const THROW_DELAY = 480;
const FLIGHT_MS = 680;

function makeBone(scene) {
  const bone = scene.add.graphics().setDepth(1997).setVisible(false);
  for (const [color, pad] of [[0x39271f, 2], [0xd4b68a, 0]]) {
    bone.fillStyle(color);
    bone.fillRect(-12, -3 - pad, 24, 6 + pad * 2);
    for (const x of [-12, 12]) {
      bone.fillCircle(x, -3, 4 + pad);
      bone.fillCircle(x, 3, 4 + pad);
    }
  }
  bone.fillStyle(0xfff4d0).fillRect(-12, -3, 24, 3);
  for (const x of [-12, 12]) bone.fillCircle(x, -4, 3);
  return bone;
}

export class Gargoyle extends Phaser.GameObjects.Sprite {
  constructor(scene) {
    const foot = scene.player.y + scene.playerBodyHeight / 2;
    super(scene, scene.player.x + 450, foot - 340, 'gargoyle', 0);
    scene.add.existing(this);
    this.isBoss = true;
    this.maxHealth = HEALTH;
    this.visualHalfWidth = 36;
    this.visualHalfHeight = 38;
    this.wingHalfWidth = 76;
    this.health = HEALTH;
    this.footY = foot;
    this.startPhase('approach');
    this.flightTime = 0;
    this.setDepth(foot + 1);
    this.pose(0);
    this.shadow = scene.add.ellipse(this.x, foot, 80, 14, 0x160f17, 0.3).setDepth(-1);
    this.bar = scene.add.rectangle(this.x, this.y - 98, 48, 5, 0x211617).setDepth(1998);
    this.fill = scene.add.rectangle(this.x - 22, this.y - 98, 44, 3, 0xff9944).setOrigin(0, 0.5).setDepth(1999);
    this.bone = makeBone(scene);
    this.mark = scene.add.ellipse(0, 0, 84, 48, 0xff721d, 0.25)
      .setStrokeStyle(2, 0xffca68).setDepth(-1).setVisible(false);
    this.once('destroy', () => {
      this.bone.destroy();
      this.mark.destroy();
      this.shadow.destroy();
      this.bar.destroy();
      this.fill.destroy();
    });
  }

  pose(frame) {
    const [x, y] = CHEST[frame];
    this.setFrame(frame).setOrigin((this.flipX ? 192 - x : x) / 192, y / 160);
  }

  startPhase(phase) {
    this.phase = phase;
    this.elapsed = 0;
    this.startX = this.x;
    this.startY = this.y;
  }

  crossesDiveShot(x, y, spread) {
    // Include the last rendered position as well as this frame's position.
    const reach = this.wingHalfWidth + spread;
    return this.y - this.visualHalfHeight < y &&
      x >= Math.min(this.previousX, this.x) - reach &&
      x <= Math.max(this.previousX, this.x) + reach;
  }

  signalAttack() {
    // Choose once, on the very frame the player sees the warning.
    if (!this.scene.isProne) {
      this.startPhase('windup');
      this.pose(3);
      return;
    }
    this.startPhase('throw');
    this.mark.setPosition(this.scene.player.x, this.footY).setVisible(true);
    this.bone.setPosition(this.x - 40, this.y + 8).setAngle(-45).setVisible(true);
  }

  throwBone(flap, bob) {
    const t = Phaser.Math.Clamp((this.elapsed - THROW_DELAY) / FLIGHT_MS, 0, 1);
    this.y = this.startY + bob * 0.5;
    this.pose(t === 0 ? flap : 3);
    this.mark.setAlpha(0.7 + 0.3 * Math.cos(this.elapsed / 55));
    this.bone.setPosition(
      Phaser.Math.Linear(this.startX - 40, this.mark.x, t),
      Phaser.Math.Linear(this.startY + 8, this.mark.y - 10, t) - 260 * t * (1 - t),
    ).setAngle(-45 + 720 * t);
    if (t < 1) return;

    this.bone.setVisible(false);
    this.mark.setVisible(false);
    const { player, playerBodyHeight } = this.scene;
    const dx = (player.x - this.mark.x) / (this.mark.width / 2);
    const dy = (player.y + playerBodyHeight / 2 - this.mark.y) / (this.mark.height / 2);
    if (dx * dx + dy * dy <= 1) this.scene.hitByBone();
    this.startPhase('recover');
  }

  fly(delta) {
    const scene = this.scene;
    this.previousX = this.x;
    const player = scene.player;
    const foot = player.y + scene.playerBodyHeight / 2;
    this.elapsed += delta;
    this.flightTime += delta;
    const flap = WINGBEAT[Math.floor(this.flightTime / 95) % WINGBEAT.length];
    const bob = Math.sin(this.flightTime * Math.PI / 380) * 9;
    if (this.phase === 'approach') {
      this.footY = foot;
      const t = Math.min(1, this.elapsed / 1000);
      const ease = 1 - (1 - t) ** 2;
      this.x = Phaser.Math.Linear(this.startX, player.x + 155, ease);
      this.y = Phaser.Math.Linear(this.startY, foot - HOVER_HEIGHT, ease) + bob;
      this.setFlipX(false);
      this.pose(flap);
      if (t === 1 && !scene.isFallen) this.signalAttack();
    } else if (this.phase === 'throw') {
      this.throwBone(flap, bob);
    } else if (this.phase === 'windup') {
      this.footY = foot;
      this.x = player.x + 155;
      this.y = foot - HOVER_HEIGHT + bob;
      this.pose(3);
      if (this.elapsed >= 760) {
        this.startPhase('dive');
        this.resolved = false;
      }
    } else if (this.phase === 'dive') {
      // The ground lane and destination are fixed at takeoff. The low part of
      // the pass clears a prone hero but stays within reach of an upward kick.
      const t = Math.min(1, this.elapsed / DIVE_MS);
      this.x = this.startX - 310 * t;
      this.y = Phaser.Math.Linear(this.startY, this.footY - 94, 4 * t * (1 - t));
      this.pose(t < 0.38 ? 4 : t < 0.7 ? 5 : flap);
      if (!this.resolved && Math.abs(this.x - player.x) <= 42 &&
          Math.abs(foot - this.footY) <= 30 && this.y + this.visualHalfHeight >= foot - 78) {
        this.resolved = true;
        scene.resolveLeapContact(this);
      }
      if (t >= 1) this.startPhase('recover');
    } else if (this.phase === 'recover') {
      const t = Math.min(1, this.elapsed / 720);
      this.x = Phaser.Math.Linear(this.startX, player.x + 220, t * t * (3 - 2 * t));
      this.setFlipX(t < 0.85);
      this.y = Phaser.Math.Linear(this.startY, foot - HOVER_HEIGHT, t) - 70 * Math.sin(t * Math.PI);
      this.pose(flap);
      if (t === 1) this.startPhase('approach');
    }
    const altitude = this.footY - this.y;
    this.setDepth(this.footY + 1);
    this.shadow.setPosition(this.x, this.footY).setScale(1 - altitude / 580);
    const barY = this.y - 98;
    this.bar.setPosition(this.x, barY);
    this.fill.setPosition(this.x - 22, barY);
  }

  leave() {
    this.setActive(false).clearTint();
    this.bone.setVisible(false);
    this.mark.setVisible(false);
    this.bar.setVisible(false);
    this.fill.setVisible(false);
    if (this.health === 0) { this.scene.farmBossDefeated = true; return this.fall(); }

    this.shadow.setVisible(false);
    this.scene.tweens.add({
      targets: this, y: -120, x: this.x - 160, duration: 540,
      ease: 'Quad.easeIn', onComplete: () => this.destroy(),
    });
  }

  fall() {
    const scene = this.scene;
    const landX = Phaser.Math.Clamp(this.x + (scene.facingRight ? 40 : -40), 78, scene.levelWidth - 78);
    this.footY = Phaser.Math.Clamp(this.footY,
      scene.getRoadPlayAreaTopAt(landX), scene.getRoadPlayAreaBottomAt(landX));

    // The fall frames share a ground line, 52 px below the chest in frame 0.
    this.setTexture('gargoyle_fall', 0).setOrigin(0.5, 152 / 160);
    this.y += 52;
    this.startPhase('fall');
    const shadowScale = this.shadow.scaleX;
    scene.tweens.addCounter({
      from: 0, to: 1, duration: 360,
      onUpdate: tween => {
        const t = tween.getValue();
        this.x = Phaser.Math.Linear(this.startX, landX, t);
        this.y = Phaser.Math.Linear(this.startY, this.footY, t * t) - 48 * t * (1 - t);
        if (t >= 0.45) this.setFrame(1);
        this.shadow.setPosition(this.x, this.footY - 4).setScale(Phaser.Math.Linear(shadowScale, 1.4, t), 1);
      },
      onComplete: () => {
        this.setFrame(2).setDepth(this.footY - 0.5);
        scene.time.delayedCall(100, () => {
          this.setFrame(3);
          this.phase = 'fallen';
        });
      },
    });
  }

  hit(weapon) {
    this.health = Math.max(0, this.health - DAMAGE[weapon]);
    this.fill.width = 44 * this.health / HEALTH;
    if (!this.health) return this.leave();
    this.setTint(0xff8962);
    this.scene.time.delayedCall(90, () => { if (this.active) this.clearTint(); });
    if (weapon === 'fists') this.startPhase('recover');
  }
}
