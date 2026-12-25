import { launch, advanceLeap } from './leap.js';
import { Math as PM } from 'phaser';

// The sheet has different silhouettes and baselines for each pose.
const frames = [
  [22, 6, 422, 440], [494, 10, 556, 412], [1052, 118, 476, 328],
  [24, 530, 392, 482], [560, 530, 376, 482], [1044, 457, 466, 556],
];
const patterns = {
  hunter: ['jump', 'slam', 'sweep', 'wave'],
  beast: ['jump', 'wave', 'jump', 'slam'],
  foreman: ['charge', 'sweep', 'hook', 'slam'],
  frenzy: ['cargo', 'charge', 'hook', 'sweep', 'slam'],
};
const range = { jump: 330, slam: 112, sweep: 145, hook: 370, wave: 360, charge: 420, cargo: 480 };

export class ArenaBoss {
  constructor(scene) {
    this.s = scene;
    this.mill = !!scene.mill;
    this.left = scene.farmRoad?.arena.x ?? scene.levelWidth - 800;
    this.max = this.mill ? 60 : 48;
    this.turn = 0;
    this.clock = 0;
    this.phase = 'waiting';
    this.dir = -1;
    const texture = scene.textures.get('bosses');
    frames.forEach((rect, i) => {
      if (!texture.has('pose' + i)) texture.add('pose' + i, 0, ...rect);
    });
    const a = this.actor = scene.add.image(this.left + 565, 0, 'bosses', 'pose0').setVisible(false);
    a.footY = 462;
    a.visualHalfWidth = 58;
    a.visualHalfHeight = this.mill ? 91 : 78;
    a.health = this.max;
    scene.createActorShadow(a, 118, 24);
    this.floor = scene.add.graphics().setDepth(340);
    this.effects = scene.add.graphics().setDepth(900);
    this.hud = scene.add.graphics().setDepth(2000).setScrollFactor(0);
    this.title = scene.add.text(400, 18, '', {
      font: 'bold 17px monospace', color: '#ffe6ad', stroke: '#120e11', strokeThickness: 4,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(2001);
    this.cue = scene.add.text(400, 68, '', {
      font: 'bold 18px monospace', backgroundColor: '#160f15', padding: { x: 9, y: 4 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(2001).setVisible(false);
    if (!this.mill) {
      scene.addToParallaxLayer('road', scene.add.image(this.left + 530, 389, 'swamp_hut')
        .setDisplaySize(370, 265).setOrigin(0.5, 1).setDepth(-1));
    }
    const markers = this.mill ? scene.mapData.layers.find(l => l.name === 'supports').objects :
      [{ x: 290 + this.left, y: 418 }, { x: 495 + this.left, y: 490 }];
    this.posts = markers.map(({ x, y }) => {
      const g = scene.add.graphics().setPosition(x, y).setDepth(y - 1).setAlpha(0.82);
      const h = this.mill ? 115 : 34;
      g.fillStyle(0x100d10, 0.6).fillEllipse(0, 0, 78, 20);
      g.fillStyle(0x573427).fillRect(-20, -h, 40, h);
      for (let i = -18; i < 20; i += 6) g.fillStyle(i < 0 ? 0x966240 : 0x381f1d).fillRect(i, -h, 3, h);
      g.fillStyle(0xe4ac69).fillEllipse(0, -h, 42, 16);
      g.lineStyle(2, 0x794329).strokeEllipse(0, -h, 28, 10);
      if (this.mill) g.fillStyle(0xe4a439).fillRect(-21, -80, 42, 9).fillRect(-21, -64, 42, 9);
      scene.addToParallaxLayer('road', g);
      return g;
    });
  }

  // Short effects use the same Web Audio output as the dodge cue.
  sound(from, to, seconds) {
    const sound = this.s.sound;
    const ctx = sound.context;
    if (!ctx || !sound.destination) return;
    const source = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    source.type = 'sawtooth';
    source.frequency.setValueAtTime(from, now);
    source.frequency.exponentialRampToValueAtTime(to, now + seconds);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(gain).connect(sound.destination);
    source.start();
    source.stop(now + seconds);
  }

  intro(t) {
    const a = this.actor;
    const g = this.effects.clear();
    if (this.mill) {
      const split = Math.max(0, (t - 0.32) / 0.68);
      for (const dir of [-1, 1]) {
        const x = a.x + dir * (76 + split * 158);
        const y = a.footY - 180 + split * split * 320;
        g.lineStyle(4, 0x91857a, 1 - split).lineBetween(x, y, a.x, 0);
        for (let i = 0; i < 3; i++) {
          g.fillStyle(0x291716, 1 - split).fillRect(x - 76, y + i * 36, 152, 36)
            .fillStyle(0x76402b, 1 - split).fillRect(x - 74, y + i * 36 + 2, 148, 26)
            .fillStyle(0xe59a57, 1 - split).fillCircle(x - dir * 65, y + i * 36 + 16, 13);
        }
      }
    } else {
      this.scout.setPosition(a.x - 100 - 570 * t * t, 455)
        .setFrame([0, 1, 2, 1][Math.floor(t * 16) % 4]);
    }
    a.setAlpha(Math.min(1, t * 2));
    if (t >= 1) {
      this.scout?.destroy();
      this.effects.clear();
      this.recover(650);
    }
  }

  get target() {
    return this.fighting && this.phase !== 'intro' && this.actor.visible ? this.actor : null;
  }

  get hooked() { return this.phase === 'pull'; }
  get angry() { return this.actor.health <= this.max / 2; }

  skip() {
    const s = this.s;
    if (s.isPaused || this.phase !== 'waiting') return;
    s.zombieCombat.endGrab(true);
    for (const wolf of s.werewolves) wolf.destroy();
    s.werewolves = [];
    s.werewolfSpawns = [];
    s.player.setPosition(this.left + 200, 462 - s.playerBodyHeight / 2).setFlipX(false);
    s.facingRight = true;
    s.cameras.main.scrollX = this.left;
  }

  enter(phase, duration, text = '', color = '#ffbf52') {
    this.phase = phase;
    this.age = 0;
    this.duration = duration;
    this.cue.setText(text).setColor(color).setVisible(!!text);
  }

  recover(ms, text = '') {
    this.actor.setVisible(true);
    this.enter('recover', ms, text, '#91ffc6');
  }

  hit(damage) {
    if (!this.fighting) return;
    const a = this.actor;
    a.health = Math.max(0, a.health - damage);
    this.flash = this.clock + 115;
    if (a.health) return;
    this.fighting = false;
    a.state = 'dead';
    this.floor.clear();
    this.effects.clear();
    this.hud.clear();
    this.title.setText('');
    this.enter('dead', 1700, this.mill ? 'THE FOREMAN FALLS' : 'SAWMILL  >>');
    a.setVisible(true).clearTint();
    this.sound(this.mill ? 215 : 97, 19, 1.25);
    this.s.cameras.main.shake(250, 0.008);
    if (!this.mill) {
      this.s.cameras.main.setBounds(0, 0, this.s.levelWidth, 600);
      a.setTexture('zombie_atlas', 'side_death_5').setOrigin(0.5, 116 / 128)
        .setDisplaySize(182, 128).setPosition(a.x, a.footY);
      a.visualHalfHeight = 0;
      this.effects.fillStyle(0xffcc66, 0.23).fillTriangle(this.left + 790, 140,
        this.left + 280, 540, this.left + 760, 550);
    }
  }

  hurt(amount) {
    const s = this.s;
    if (!s.isPlayerHurt && !s.isFallen && !s.isGameOver) s.takeStaggerHit(amount);
  }

  windup(move) {
    const s = this.s;
    const a = this.actor;
    this.move = move;
    this.from = a.x;
    this.dir = Math.sign(s.player.x - a.x) || 1;
    this.tx = s.player.x;
    this.ty = s.zombieCombat.playerFoot;
    this.struck = false;
    const high = move === 'jump' || move === 'sweep';
    const instructions = high ? (s.touch ? 'HOLD DODGE' : 'HOLD X') : move === 'cargo' ? 'LEAVE THE SHADOW' : 'STEP ASIDE';
    this.enter('warn', move === 'cargo' ? 1350 : this.angry ? 700 : 900,
      move.toUpperCase() + '   ' + instructions, high ? '#ff7466' : '#ffbd55');
  }

  strike() {
    const a = this.actor;
    const s = this.s;
    const p = s.player;
    const move = this.move;
    this.impact = this.clock + 210;
    if (this.mill) this.sound(move === 'charge' ? 85 : 156, move === 'charge' ? 205 : 40, 0.42);
    const lane = Math.abs(s.zombieCombat.playerFoot - this.ty) < 33;
    const post = this.posts.find(g => g.active && Math.abs(g.x - this.tx) < 54 && Math.abs(g.y - this.ty) < 38);
    if (move === 'jump') {
      a.visualHalfHeight = 62.5;
      a.y = a.footY - a.visualHalfHeight;
      launch(s, a);
      this.enter('leap', a.leap.duration);
      return;
    }
    if (move === 'charge' || move === 'wave') {
      this.enter('rush', 940);
      return;
    }
    if (move === 'cargo') {
      this.s.cameras.main.shake(145, 0.006);
      if (lane && Math.abs(p.x - this.tx) < 110) this.hurt(3);
      if (Math.abs(a.x - this.tx) < 125 && Math.abs(a.footY - this.ty) < 44) this.hit(10);
      if (!a.health) return;
    } else if (move === 'hook' && lane && Math.abs(p.x - this.tx) < 80) {
      if (s.isProne || s.isPlayerHurt || s.isShooting) this.hurt(2);
      else {
        s.cancelFistCombo();
        s.stopRunTween();
        s.setIdlePlayerTexture();
        this.enter('pull', 1100, s.touch ? 'HOOKED   TAP ATTACK' : 'HOOKED   PRESS SPACE / Z');
        return;
      }
    } else if (move === 'slam') {
      if (post) {
        post.destroy();
        this.recover(3000, 'STUCK   ATTACK!');
        return;
      }
      if (lane && Math.abs(p.x - this.tx) < 65) this.hurt(2);
    } else if (move === 'sweep' && Math.abs(p.x - a.x) < 190 && Math.abs(s.zombieCombat.playerFoot - a.footY) < 55) {
      if (s.dodge?.protected) s.dodge.evade();
      else this.hurt(2);
    }
    this.recover(1700);
  }

  rush(t) {
    const s = this.s;
    const a = this.actor;
    const wave = this.move === 'wave';
    const dest = PM.Clamp(this.tx + this.dir * 230, this.left + 65, this.left + 735);
    a.x = PM.Linear(this.from, dest, t);
    if (wave) {
      a.setVisible(false);
      this.floor.lineStyle(5, 0xb9efff).strokeEllipse(a.x, a.footY, 104, 34)
        .lineStyle(2, 0x9bdbff).strokeEllipse(a.x, a.footY, 138, 50);
    }
    if (this.mill) {
      const post = this.posts.find(g => g.active && Math.abs(g.x - a.x) < 45 && Math.abs(g.y - a.footY) < 36);
      if (post) {
        post.destroy();
        this.recover(3100, 'SAW JAMMED   ATTACK!');
        return;
      }
    }
    if (!this.struck && Math.abs(s.player.x - a.x) < 45 && Math.abs(s.zombieCombat.playerFoot - a.footY) < 33) {
      this.struck = true;
      this.hurt(2);
    }
    if (t >= 1) this.recover(1600);
  }

  leap(delta) {
    const a = this.actor;
    const t = advanceLeap(this.s, a, delta);
    a.x = PM.Clamp(a.x, this.left + 55, this.left + 745);
    a.footY = a.jumpBaseY + a.visualHalfHeight;
    if (t >= 1) {
      a.state = 'ground';
      if (this.angry && !this.second) {
        this.second = true;
        this.windup('jump');
      } else this.recover(this.second ? 2350 : 1600);
    }
  }

  update(delta) {
    const s = this.s;
    const a = this.actor;
    const p = s.player;
    this.clock += delta;
    this.age += delta;
    if (this.phase === 'dead') {
      if (!this.mill) {
        if (p.x >= s.levelWidth - 40) s.changeLevel(1);
      } else if (this.age >= this.duration) {
        s.levelTransitioning = true;
        s.stopRunTween();
        s.player.anims.stop();
        this.effects.clear();
        this.cue.setVisible(false);
        s.add.image(400, 300, 'works').setScrollFactor(0).setDisplaySize(1800, 600).setTint(0x686078).setDepth(3000);
        const horizon = s.add.graphics().setScrollFactor(0).setDepth(3001);
        for (let i = 0; i < 40; i++) {
          const y = 485 - Math.floor(82 * Math.sin(i * 83) ** 2);
          horizon.fillStyle(0x0b0c19).fillRect(i * 20, y, 21, 600 - y);
          for (let j = 0; j < 11; j++) {
            if ((j * i + i) % 5 > 1) horizon.fillStyle(0xffb662, 0.7)
              .fillRect(i * 20 + 4 + j % 2 * 8, y + 6 + j * 6, 4, 4);
          }
        }
        s.add.text(400, 272, 'ROADBLOCK\n\nTHE ROAD TO THE CITY IS CLEAR\n\nU  •  RETURN TO THE FOREST', {
          font: 'bold 25px monospace', align: 'center', color: '#ffce80', stroke: '#15131b', strokeThickness: 6,
        }).setScrollFactor(0).setOrigin(0.5).setDepth(3001);
        s.input.keyboard.once('keydown-U', () => s.scene.restart({ levelIndex: 1 }));
      } else {
        a.x += delta * 0.22;
        a.angle += delta * 0.05;
        a.setAlpha(1 - this.age / this.duration);
        this.effects.clear().lineStyle(7, 0x817568).lineBetween(a.x, a.y, s.levelWidth, 490);
      }
      return;
    }
    if (!this.fighting) {
      this.cue.setVisible(false);
      if (p.x < this.left + 60 || s.zombieCombat.grab || s.zombieCombat.stomp || s.isFallen) return;
      if (s.werewolves.length || s.werewolfSpawns.length) {
        this.cue.setText('DEFEAT THE PACK').setVisible(true);
        return;
      }
      // Keep the remaining workers outside the locked arena.
      if (this.mill) {
        for (const z of s.zombies) {
          z.knockdownTimer?.remove(false);
          z.stunTimer?.remove(false);
          z.hitTween?.stop();
          s.extinguishZombie(z);
          z.healthBarBg.destroy();
          z.healthBarFill.destroy();
          z.destroy();
        }
        s.zombies = [];
      }
      this.fighting = true;
      a.setVisible(true);
      this.enter('intro', 1300, this.mill ? 'BAIT A CHARGE INTO A POST' : 'BAIT A SLAM ON A STUMP', '#91ffc6');
      if (!this.mill) {
        this.scout = s.add.image(a.x, 455, 'werewolf', 0).setFlipX(true)
          .setScale(s.enemyVisibleHeight / s.werewolfVisibleSourceHeight).setDepth(507);
      }
      this.sound(55, this.mill ? 202 : 29, 0.88);
      s.cameras.main.setBounds(this.left, 0, 800, 600);
    }
    this.floor.clear();
    this.effects.clear();
    const dx = p.x - a.x;
    const dy = s.zombieCombat.playerFoot - a.footY;
    const t = Math.min(1, this.age / this.duration);
    if (this.phase === 'intro') {
      this.draw();
      this.intro(t);
      return;
    }
    if (this.phase === 'recover' && t >= 1) this.enter('approach', 1);
    if (this.phase === 'approach') {
      const list = this.mill ? (this.angry ? patterns.frenzy : patterns.foreman) :
        (this.angry ? patterns.beast : patterns.hunter);
      const move = list[this.turn % list.length];
      this.dir = Math.sign(dx) || 1;
      const step = delta * (this.angry ? 0.21 : 0.15);
      const scale = step / (Math.hypot(dx, dy) || 1);
      if (Math.abs(dx) > 85) a.x += dx * scale;
      a.footY += PM.Clamp(dy, -step, step);
      if (Math.abs(dx) <= range[move] && Math.abs(dy) < 14) {
        this.turn++;
        this.second = false;
        this.windup(move);
      }
    } else if (this.phase === 'warn') {
      if (this.move === 'cargo') {
        this.floor.fillStyle(0x090710, 0.74).fillEllipse(this.tx, this.ty, 225, 70);
        const y = this.ty - 320 * (1 - t * t * t);
        this.effects.lineStyle(4, 0x575360).lineBetween(this.tx, 0, this.tx, y)
          .fillStyle(0x6a3925).fillRect(this.tx - 110, y - 40, 220, 40)
          .fillStyle(0xbf8048).fillEllipse(this.tx + 108, y - 20, 20, 40);
      } else if (this.move !== 'jump' && this.move !== 'sweep') {
        const w = this.move === 'slam' ? 130 : 800;
        this.floor.fillStyle(0xff9a27, 0.3).fillRect(this.move === 'slam' ? this.tx - 65 : this.left, this.ty - 33, w, 66);
      }
      if (t >= 1) this.strike();
    } else if (this.phase === 'rush') this.rush(t);
    else if (this.phase === 'leap') this.leap(delta);
    else if (this.hooked) {
      p.x -= PM.Clamp(dx, -delta * 0.2, delta * 0.2);
      this.effects.lineStyle(5, 0xb6a795).lineBetween(a.x, a.y, p.x, p.y - 20);
      if (t >= 1) {
        this.hurt(3);
        this.recover(1600);
      }
    }
    if (this.fighting) this.draw();
  }

  draw() {
    const a = this.actor;
    const warn = this.phase === 'warn';
    const leap = this.phase === 'leap';
    const walking = this.phase === 'approach' || this.phase === 'rush';
    const stride = walking ? Math.floor(this.clock / 155) % 2 : 0;
    const pose = this.mill ? (warn ? 5 : 3 + stride) : leap ? 1 : warn || this.angry || stride ? 2 : 0;
    const height = [164, 125, 121, 186, 186, 208][pose];
    a.visualHalfHeight = height / 2;
    if (!leap) a.y = a.footY - a.visualHalfHeight;
    a.setFrame('pose' + pose).setScale(height / frames[pose][3]).setFlipX(this.dir !== 1).setDepth(a.footY);
    a.setTint(this.clock < this.flash ? 0xff5555 : warn ? 0xffb583 : 0xffffff);
    if (this.mill && this.angry) {
      // The visor glows through the broken mask.
      const offset = pose === 5 ? 43 : 24;
      this.effects.fillStyle(0xff5726).fillRect(a.x + this.dir * offset - 6, a.footY - 165, 12, 3);
    }
    if (this.clock < this.impact && this.move === 'slam') {
      this.effects.lineStyle(6, 0xffc270).lineBetween(a.x, a.y, this.tx, this.ty)
        .lineStyle(4, 0xffedb5).strokeEllipse(this.tx, this.ty, 125, 50);
    }
    if (warn && this.move === 'hook') {
      const t = (this.age / this.duration) ** 4;
      const x = PM.Linear(a.x, this.tx, t);
      this.effects.lineStyle(5, 0xa59a90).lineBetween(a.x, a.y, x, this.ty - 56)
        .strokeCircle(x, this.ty - 56, 10);
    }
    if (warn && this.move === 'sweep') {
      const length = Math.sin(this.age * 0.023) * 160;
      this.effects.lineStyle(5, 0xe7d3af).lineBetween(a.x, a.y, a.x + length, a.y - 24);
    }
    if (this.mill && this.angry) {
      for (let i = 0; i < 10; i++) {
        const t = (this.clock / 360 + i / 10) % 1;
        this.effects.fillStyle(0xffbf50, 1 - t).fillRect(a.x + (this.dir || -1) * (54 + t * 80), a.y + 55 * Math.sin(i) * t, 6, 3);
      }
    }
    this.title.setText((this.mill ? 'THE FOREMAN' : 'THE HUNTSMAN') + (this.angry ? '   II' : '   I'));
    this.hud.clear().fillStyle(0x120e11).fillRect(237, 31, 326, 14)
      .fillStyle(this.angry ? 0xff442a : 0xe69942).fillRect(240, 34, 320 * a.health / this.max, 8);
  }
}
