const GRAB_MS = 1000;
const HIT_GRACE_MS = 800;
const CRAWL_REACH = 60;
const BODY_DEPTH = 20;
const ROLES = ['walker', 'grabber', 'hungry', 'clumsy'];

// All movement targets use the road's foot coordinates. GameScene applies
// separation and the same swept road collision to walking, lunges and throws.
export class ZombieCombat {
  constructor(scene) {
    this.scene = scene;
    this.grab = null;
    this.stomp = null;
    this.grace = 0;
  }

  prepare(zombie, index) {
    zombie.role = ROLES[index % ROLES.length];
    zombie.walkSpeed = 45 + Math.random() * 10;
    zombie.attack = null;
    zombie.recovery = 0;
    zombie.crawling = false;
    zombie.flank = null;
  }

  wakeNearby(radius) {
    const s = this.scene;
    // The arena boss is active even while waiting at the far end of the farm.
    if (s.gargoyle?.active && s.gargoyle.phase !== 'waiting') return;
    if (s.openingPending) {
      const wreck = s.burningCars[0]?.car;
      if (s.gargoyle?.active && wreck && s.player.x < wreck.x + wreck.displayWidth / 2) return;
      s.openingPending = false;
    }
    const checkpointExit = s.farmRoad.checkpoint.x + s.farmRoad.checkpoint.width;
    for (const z of s.zombies) {
      if (z.activated || Math.abs(z.x - s.player.x) > radius) continue;
      if (z.x >= checkpointExit && s.player.x < checkpointExit - 100) continue;
      s.beginZombieEmergence(z);
    }
  }

  get playerFoot() {
    return this.scene.player.y + this.scene.playerBodyHeight / 2;
  }

  bodySpacing(z) {
    return z.crawling ? 52 : 38;
  }

  // Both actors use the same footprint during swept movement. A zombie
  // getting up under the player must still let them move apart.
  blocksMovement(z, dx, dy) {
    if (!z.active || !z.activated || z.isEmerging || z.isKnockedDown) return false;
    if (Math.abs(dx) >= this.bodySpacing(z) || Math.abs(dy) >= BODY_DEPTH) return false;
    const oldX = this.scene.player.x - z.x;
    const oldY = this.playerFoot - z.footY;
    return dx * oldX < 0 || Math.abs(dx) < Math.abs(oldX) || Math.abs(dy) < Math.abs(oldY);
  }

  // The player can stand over a fallen or emerging zombie. Ease it out
  // on its own side, even when a wall stops it short of full separation.
  separateFromPlayer(z, nextX, delta) {
    if (z.isKnockedDown || Math.abs(z.footY - this.playerFoot) >= BODY_DEPTH) return nextX;
    const dx = z.x - this.scene.player.x;
    const overlap = this.bodySpacing(z) - Math.abs(dx);
    if (overlap <= 0) return nextX;
    const side = Math.sign(dx) || (z.x < this.scene.levelWidth / 2 ? 1 : -1);
    const step = Math.min(overlap, 100 * delta / 1000);
    return z.x + side * Math.max(step, (nextX - z.x) * side);
  }

  // Only the front zombie on each side can reach the player. Reserve the
  // attack for one of them until its lunge ends or a hit interrupts it.
  chooseAttacker() {
    const s = this.scene;
    if (this.grace || this.grab || s.isFallen || s.isPlayerHurt || s.isGameOver) return;
    let left, right;
    for (const z of s.zombies) {
      if (!z.active || !z.activated || z.isEmerging || z.isKnockedDown) continue;
      if (z.attack) return;
      if (Math.abs(this.playerFoot - z.footY) >= s.depthTolerance) continue;
      if (z.x < s.player.x) {
        if (!left || z.x > left.x) left = z;
      } else if (!right || z.x < right.x) right = z;
    }

    let next;
    for (const z of [left, right]) {
      if (!z || z.stunned || z.flank || z.recovery > 0) continue;
      const distance = Math.abs(s.player.x - z.x);
      const range = z.crawling ? CRAWL_REACH : z.role === 'hungry' ? 113 : 100;
      if (!distance || distance > range || !s.farmRoad.clear(z.x, z.footY, s.player.x, this.playerFoot)) continue;
      if (!next || distance < Math.abs(s.player.x - next.x)) next = z;
    }
    if (next) this.beginAttack(next, s.player.x - next.x);
  }

  // With another zombie already closing on this side, take a free lane,
  // pass the player and turn back. Abandon the route if it hits a barrier.
  flankTarget(z, dx, delta) {
    const s = this.scene;
    const road = s.farmRoad;
    if (!z.flank && !z.triedFlank && Math.abs(dx) < 260 && Math.abs(dx) > 102) {
      const covered = s.zombies.some(other => other !== z && other.activated &&
        !other.isEmerging && !other.isKnockedDown && !other.crawling &&
        !other.flank && (other.x - z.x) * dx > 0 && (s.player.x - other.x) * dx > 0);
      if (covered) {
        z.triedFlank = true;
        const centre = (road.edge(s.player.x) + road.edge(s.player.x, true)) / 2;
        const side = this.playerFoot > centre ? -1 : 1;
        for (const lane of [side, -side]) {
          if (s.zombies.some(other => other.flank?.lane === lane)) continue;
          const y = this.playerFoot + lane * 49;
          const x = s.player.x + Math.sign(dx) * 74;
          if (y < road.edge(x) || y > road.edge(x, true) || !road.clear(z.x, z.footY, x, y)) continue;
          z.flank = { lane, direction: Math.sign(dx), remaining: 4600 };
          break;
        }
      }
    }
    const route = z.flank;
    if (!route) return null;
    route.remaining -= delta;
    const x = s.player.x + route.direction * 74;
    const y = Math.max(road.edge(x), Math.min(road.edge(x, true), this.playerFoot + route.lane * 49));
    if (route.remaining <= 0 || dx * route.direction < -60 || Math.abs(dx) > 320 ||
        Math.abs(y - this.playerFoot) < 30 || !road.clear(z.x, z.footY, x, y)) {
      z.flank = null;
      return null;
    }
    // Get clear of the player's body before crossing the road behind them.
    return { x: Math.abs(y - z.footY) > 12 ? z.x : x, y };
  }

  advance(z, delta) {
    const s = this.scene;
    const here = { x: z.x, y: z.footY };
    if (z.stunned || z === this.grab?.zombie || s.isGameOver) return here;
    if (z.recovery > 0) {
      z.recovery -= delta;
      if (z.recovery < 400 && !z.crawling) z.anims.play('zombie_idle', true);
      return here;
    }
    if (z.attack) return this.advanceAttack(z, delta);

    const dx = s.player.x - z.x;
    const dy = this.playerFoot - z.footY;
    const distance = Math.hypot(dx, dy);
    const clear = s.farmRoad.clear(z.x, z.footY, s.player.x, this.playerFoot);
    if (clear) {
      z.waypoint = null;
    } else {
      z.flank = null;
      if (!z.waypoint || s.time.now >= z.repathAt ||
          Math.hypot(z.x - z.waypoint.x, z.footY - z.waypoint.y) < 2) {
        z.waypoint = s.farmRoad.detour(z.x, z.footY, s.player.x, this.playerFoot);
        z.repathAt = s.time.now + 250;
      }
    }
    const target = clear && !z.crawling ? this.flankTarget(z, dx, delta) : z.waypoint;
    // Approach a spot beside the player so a vertical approach doesn't
    // get stuck against their footprint and waiting zombies don't pile in.
    const spacing = z.crawling ? 56 : 50;
    const approachX = clear ? dx - Math.sign(dx || 1) * spacing : dx;
    const tx = target ? target.x - z.x : approachX;
    const ty = target ? target.y - z.footY : dy;
    z.facingRight = (target ? tx || dx : dx) > 0;
    z.setFlipX(!z.facingRight);
    if (clear && !target && Math.abs(dx) <= spacing + 1 && Math.abs(dy) < s.depthTolerance) {
      if (!z.crawling) {
        s.setZombieCollisionPose(z, 'idle');
        z.anims.play('zombie_idle', true);
      }
      return here;
    }
    let speed = z.walkSpeed;
    if (z.crawling) speed = 33;
    else if (z.role === 'hungry' && (distance < 270 || z.flank)) speed = 90;
    else if (distance < 170 || z.flank) speed += 30;
    const step = Math.min(1, speed * delta / 1000 / (Math.hypot(tx, ty) || 1));
    if (z.crawling) {
      z.anims.play('zombie_crawl', true);
    } else {
      s.setZombieCollisionPose(z, 'walk');
      z.anims.play('zombie_walk', true);
      z.anims.timeScale = speed / 55;
    }
    return { x: z.x + tx * step, y: z.footY + ty * step };
  }

  beginAttack(z, dx) {
    const hungry = z.role === 'hungry';
    z.attack = {
      age: 0, direction: Math.sign(dx) || 1,
      windup: z.worker === 'axe' ? 770 : z.crawling ? 400 : hungry ? 265 : 340,
      speed: z.crawling ? 0 : hungry ? 150 : z.role === 'clumsy' ? 145 : 130,
    };
    z.facingRight = dx > 0;
    z.anims.stop();
    z.anims.timeScale = 1;
    z.setFlipX(!z.facingRight);
    if (z.crawling) z.setTexture('zombie_crawl', 2);
    else {
      this.scene.setZombieCollisionPose(z, 'attack');
      z.setTexture('zombie_atlas', z.role === 'grabber' ? 'side_attack_2' : 'side_attack_1');
    }
  }

  advanceAttack(z, delta) {
    const s = this.scene;
    const a = z.attack;
    const duration = z.crawling ? 120 : 540;
    const before = Math.max(0, a.age - a.windup);
    a.age += delta;
    const age = a.age - a.windup;
    const pos = { x: z.x, y: z.footY };
    if (age < 0) return pos;

    if (z.crawling) z.setFrame(3);
    else z.setFrame(age < 80 ? 'side_attack_2' : 'side_attack_3');
    const dx = (s.player.x - z.x) * a.direction;
    const reach = z.crawling ? CRAWL_REACH : 55;
    const contact = (z.crawling || age >= 80) && dx >= 0 && dx <= reach &&
      Math.abs(this.playerFoot - z.footY) < s.depthTolerance &&
      s.farmRoad.clear(z.x, z.footY, s.player.x, this.playerFoot);
    if (contact && !s.isFallen && !s.isPlayerHurt && !this.grab) {
      z.attack = null;
      z.recovery = 940;
      if (!z.crawling && z.role === 'grabber' && !s.isProne &&
          !s.isShooting && !s.horseBoss?.activeFight) {
        this.startGrab(z);
      } else {
        s.zombieHitsPlayer(z, z.worker === 'axe' ? 3 : 1);
        this.grace = HIT_GRACE_MS;
      }
    } else {
      // The charge cannot turn to track a sidestep.
      pos.x += a.direction * a.speed * (Math.min(age, duration) - before) / 1000;
      if (age >= duration) {
        z.attack = null;
        z.recovery = z.worker === 'axe' ? 1700 : 900;
        this.grace = 180;
        if (!z.crawling && z.role === 'clumsy') s.playZombieKnockdown(z);
        else if (!z.crawling) z.setFrame('side_hurt_1');
      }
    }
    return pos;
  }

  // A thrown body can sweep over several enemies, but the victims do not
  // become projectiles themselves.
  checkThrow(z, fromX) {
    const s = this.scene;
    const dir = Math.sign(z.knockbackVelocityX);
    if (Math.abs(z.knockbackVelocityX) < 90 || (z.x - fromX) * dir <= 0) {
      z.thrown = false;
      return;
    }
    for (const other of [...s.zombies]) {
      if (other === z || !other.activated || other.isEmerging || other.isKnockedDown ||
          other.crawling || (other.x - fromX) * dir <= 0 || (other.x - z.x) * dir > 36 ||
          Math.abs(other.footY - z.footY) > 20 || !s.farmRoad.clear(z.x, z.footY, other.x, other.footY)) continue;
      s.damageZombie(other, 1, { knockdown: true, showBalloon: false });
    }
  }

  startGrab(z) {
    const s = this.scene;
    const foot = this.playerFoot;
    s.cancelFistCombo();
    s.stopRunTween();
    s.isRunning = false;
    s.player.anims.stop();
    s.player.setVisible(false);
    z.setVisible(false);
    s.facingRight = z.x > s.player.x;
    const x = (z.x + s.player.x) / 2;
    const pair = s.add.image(x, foot, 'zombie_grab', 0).setOrigin(0.5, 116 / 128)
      .setFlipX(!s.facingRight).setDepth(Math.max(z.footY, foot) + 1);
    const prompt = s.add.text(x, foot - 132, s.touch ? 'ATTACK' : 'SPACE / Z', {
      font: 'bold 14px monospace', color: '#ffe6ad', backgroundColor: '#241716',
      padding: { x: 6, y: 3 },
    }).setOrigin(0.5).setDepth(2010);
    const bar = s.add.rectangle(x - 42, foot - 120, 84, 3, 0xffb03e).setOrigin(0, 0.5).setDepth(2010);
    this.grab = { zombie: z, pair, prompt, bar, age: 0 };
  }

  escape() {
    if (!this.grab.result) this.resolveGrab('escape');
  }

  resolveGrab(result) {
    const g = this.grab;
    g.result = result;
    g.age = 0;
    g.prompt.setVisible(false);
    g.bar.setVisible(false);
    g.pair.setFrame(result === 'escape' ? 3 : 2);
  }

  endGrab(interrupted = false) {
    if (!this.grab) return;
    const s = this.scene;
    const { zombie, pair, prompt, bar, result } = this.grab;
    this.grab = null;
    pair.destroy();
    prompt.destroy();
    bar.destroy();
    zombie.setVisible(true);
    s.player.setVisible(true).setFlipX(!s.facingRight);
    s.setIdlePlayerTexture();
    this.grace = result === 'bite' ? HIT_GRACE_MS : 550;
    if (interrupted) return;
    if (result === 'escape') {
      zombie.knockbackVelocityX = s.facingRight ? 345 : -345;
      zombie.recovery = 800;
      s.playZombieHitAnimation(zombie);
    } else {
      s.zombieHitsPlayer(zombie, 2);
    }
  }

  canStomp(z) {
    const s = this.scene;
    const dx = (z.x - s.player.x) * (s.facingRight ? 1 : -1);
    return z.crawling && z.health > 0 && dx >= 0 && dx <= 86 &&
      Math.abs(this.playerFoot - z.footY) < 20 &&
      s.farmRoad.clear(s.player.x, this.playerFoot, z.x, z.footY);
  }

  tryStomp() {
    const s = this.scene;
    const target = s.zombies.filter(z => this.canStomp(z))
      .sort((a, b) => Math.abs(a.x - s.player.x) - Math.abs(b.x - s.player.x))[0];
    if (!target) return false;
    s.cancelFistCombo();
    s.stopRunTween();
    s.isRunning = false;
    s.isShooting = true;
    s.player.anims.stop();
    this.stomp = { target, age: 0 };
    return true;
  }

  update(delta) {
    const s = this.scene;
    this.grace = Math.max(0, this.grace - delta);
    this.chooseAttacker();
    if (this.grab) {
      const g = this.grab;
      g.age += delta;
      if (g.result) {
        if (g.age >= 180) this.endGrab();
      } else if (g.age >= GRAB_MS) {
        this.resolveGrab('bite');
      } else {
        g.pair.setFrame(g.age < 300 || (g.age > 510 && g.age < 660) ? 0 : 1);
        g.bar.scaleX = 1 - g.age / GRAB_MS;
      }
    }
    if (this.stomp) {
      const { target, age } = this.stomp;
      this.stomp.age += delta;
      const t = this.stomp.age;
      s.player.setTexture('player_stomp', t < 75 ? 0 : t < 160 ? 1 : t < 280 ? 2 : 3);
      if (age < 160 && t >= 160 && this.canStomp(target)) {
        s.damageZombie(target, 1, { showBalloon: false });
        s.cameras.main.shake(70, 0.003);
      }
      if (t >= 380) {
        this.stomp = null;
        s.isShooting = false;
        s.setIdlePlayerTexture();
      }
    }
  }
}
