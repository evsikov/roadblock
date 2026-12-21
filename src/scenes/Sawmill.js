function inside(m, x, y) {
  return x >= m.x && x <= m.x + m.width && y >= m.y && y <= m.y + m.height;
}

function timber(g, x, y, width) {
  g.fillStyle(0x26171a).fillRoundedRect(x, y - 28, width, 32, 9);
  g.fillStyle(0x663827).fillRect(x + 5, y - 25, width - 18, 22);
  for (let i = 0; i < 4; i++) {
    g.fillStyle(i ? 0x432526 : 0x98603f).fillRect(x + i * 6 + 6, y - 25 + i * 6, width - 58, 3);
  }
  g.fillStyle(0xc18955).fillCircle(x + width - 16, y - 12, 13);
  g.lineStyle(2, 0x835135).strokeCircle(x + width - 16, y - 12, 8);
}

export class Sawmill {
  constructor(s) {
    this.s = s;
    this.time = 0;
    this.machines = s.mapData.layers.find(l => l.name === 'machines').objects;
    this.latch = this.machines.find(m => m.name === 'latch');
    const skyline = s.add.image(0, 0, 'works').setOrigin(0).setDisplaySize(1200, 400)
      .setScrollFactor(0.1).setDepth(-90);
    s.registerParallaxLayer({ id: 'woodland', digit: '4', name: 'Sawmill', color: 0xffaa44,
      scrollFactor: 0.1, objects: [skyline] });
    const deck = s.add.rectangle(0, 347, s.levelWidth, 253, 0x302a31).setOrigin(0).setDepth(-40);
    s.registerParallaxLayer({ id: 'road', digit: '0', name: 'Mill floor', color: 0xff7777,
      scrollFactor: 1, objects: [deck] });
    const layer = depth => {
      const g = s.add.graphics().setDepth(depth);
      s.addToParallaxLayer('road', g);
      return g;
    };
    this.floor = layer(0);
    this.air = layer(650);
    this.gear = s.add.graphics().setDepth(700);
    // Bake the wet decking once. Repeating panels keep the texture small.
    if (!s.textures.exists('deck')) {
      const paint = s.textures.createCanvas('deck', 800, 254);
      const c = paint.context;
      const grad = c.createLinearGradient(0, 0, 0, 254);
      for (const [t, color] of [[0,'#14121a'],[0.48,'#51454a'],[1,'#181521']]) grad.addColorStop(t, color);
      c.fillStyle = grad;
      c.fillRect(0, 0, 800, 254);
      for (let i = 0; i < 4700; i++) {
        const x = Math.random() * 800;
        const y = Math.random() * 254;
        c.fillStyle = Math.abs(x - 385) < 18 + y * 0.23 ? '#ff9f4226' : i % 2 ? '#0e0a1555' : '#9daec224';
        c.fillRect(x, y, Math.random() * 34, 1 + i % 2);
      }
      for (let y = 0; y < 254; y += 38) {
        c.fillStyle = '#09071188';
        c.fillRect(0, y, 800, 2);
        for (let x = (y % 76 ? 100 : 0); x < 800; x += 200) c.fillRect(x, y, 2, 38);
      }
      for (const y of [2,232]) {
        c.fillStyle = '#15141c';
        c.fillRect(0, y, 800, 13);
        c.fillStyle = '#c28e43';
        for (let x = 0; x < 800; x += 32) for (let i = 0; i < 9; i++) c.fillRect(x + i, y + i + 2, 15, 1);
      }
      paint.refresh();
    }
    for (let x = 0; x < s.levelWidth; x += 800) {
      s.addToParallaxLayer('road', s.add.image(x, 346, 'deck').setOrigin(0).setDepth(-30));
    }
    for (const { x, y, height, width } of s.farmRoad.blocks) {
      const g = layer(y + height);
      for (let i = 0; i < 5; i++) timber(g, x + (i % 2) * 5, y + height - 108 + i * 26, width - 6);
      g.fillStyle(0x24212a).fillRect(x + 36, y + height - 135, 9, 133);
    }
    for (const [x, text] of [[220,'BLACK PINE MILL'],[1010,'TIMBER'],[2080,'SAW LINE'],[2990,'BOILER ROOM'],[4070,'LOADING BAY']]) {
      const sign = s.add.text(x, 320, text + '  ›', {
        font: 'bold 18px monospace', color: '#ffc16e', backgroundColor: '#21191b', padding: {x: 10, y: 5},
      }).setDepth(-2);
      s.addToParallaxLayer('road', sign);
    }
  }

  prepare(z, zone) {
    z.worker = zone.properties.find(p => p.name === 'worker').value;
    z.spawnBehindHero = false;
    z.role = z.worker === 'burned' ? 'grabber' : 'walker';
    if (z.worker === 'axe') {
      z.health = z.maxHealth = 10;
      z.walkSpeed = 35;
    }
    if (z.worker === 'burned') z.walkSpeed = 82;
    if (z.worker === 'crawler') z.health = z.maxHealth = 1;
    z.helmet = z.worker === 'helmet';
  }

  wake(z) {
    z.isEmerging = false;
    if (z.worker === 'crawler') {
      z.crawling = true;
      z.visualHalfHeight = 17;
      z.visualHalfWidth = 40;
      z.visualOffsetX = 0;
      z.y = z.footY - 17;
      z.setOrigin(0.5, 99 / 128).play('zombie_crawl');
    } else z.play('zombie_idle');
    if (z.worker === 'burned') this.s.igniteZombie(z, this.time);
  }

  removeHelmet(z) {
    if (!z.helmet) return false;
    z.helmet = false;
    const hat = this.s.add.rectangle(z.x, z.footY - 96, 29, 12, 0xffb52f).setDepth(880);
    this.s.tweens.add({ targets: hat, angle: 280, y: hat.y - 60, alpha: 0, duration: 470, onComplete: () => hat.destroy() });
    return true;
  }

  belt(x, foot) {
    const m = this.machines.find(m => m.name === 'belt' && inside(m, x, foot));
    return m ? (m.y < 460 ? 85 : -85) : 0;
  }

  carryPlayer(delta) {
    const s = this.s;
    const p = s.player;
    const foot = s.zombieCombat.playerFoot;
    const speed = this.belt(p.x, foot);
    if (!speed || s.zombieCombat.grab || s.isGameOver) return;
    const x = p.x + speed * delta / 1000;
    if (!s.checkDepthCollision(x, p.y)) p.x = x;
  }

  shootLatch(x, foot, right, first) {
    const m = this.latch;
    if (!m || Math.abs(foot - m.y - 18) > 40 || (m.x > x) !== right ||
        Math.abs(m.x - x) > 500 || !this.s.farmRoad.clear(x, foot, m.x, m.y + 18) ||
        (first && Math.abs(first.x - x) < Math.abs(m.x - x))) return false;
    this.log = { x: m.x, y: m.y, width: 145, height: 32 };
    this.latch = null;
    return true;
  }

  damage(m, damage) {
    const s = this.s;
    if (inside(m, s.player.x, s.zombieCombat.playerFoot) && !(s.player.millSafe > this.time) &&
        !s.isPlayerHurt && !s.isFallen && !s.isGameOver) {
      s.player.millSafe = this.time + 950;
      s.zombieCombat.endGrab(true);
      s.zombieCombat.stomp = null;
      s.takeStaggerHit(damage);
    }
    for (const z of [...s.zombies]) {
      if (!z.activated || z.millSafe > this.time || !inside(m, z.x, z.footY)) continue;
      z.millSafe = this.time + 950;
      s.damageZombie(z, damage * 3, { knockdown: !z.crawling, showBalloon: false });
    }
  }

  update(delta) {
    this.time += delta;
    const g = this.floor.clear();
    const air = this.air.clear();
    const gear = this.gear.clear();
    for (const z of this.s.zombies) {
      if (!z.activated) continue;
      if (z.burning) this.s.updateBurningZombie(z, this.time);
      if (!z.visible || z.isKnockedDown) continue;
      const dir = z.facingRight ? 1 : -1;
      if (z.helmet) {
        const y = z.footY - 2 * z.visualHalfHeight + 7;
        gear.fillStyle(0xe89523).fillCircle(z.x, y, 12).fillRect(z.x - 16, y, 32, 5);
      }
      if (z.worker === 'axe') {
        const x = z.x + dir * 28;
        const y = z.footY - (z.attack && z.attack.age < z.attack.windup ? 122 : 78);
        gear.lineStyle(5, 0xb4784d).lineBetween(z.x + dir * 14, z.footY - 40, x, y)
          .fillStyle(0xb9c2ca).fillTriangle(x, y, x + dir * 21, y - 8, x + dir * 20, y + 14);
      }
    }
    if (this.latch) {
      const {x,y} = this.latch;
      for (let i = 0; i < 3; i++) timber(g, x, y - 23 * i, 145);
      g.fillStyle(0xe54820).fillRect(x, y, 36, 34).lineStyle(3, 0xffe682).strokeCircle(x + 18, y + 17, 12);
    }
    if (this.log) {
      this.log.y += delta * 0.24;
      timber(g, this.log.x, this.log.y + 28, 145);
      this.damage(this.log, 3);
      if (this.log.y > 595) this.log = null;
    }
    for (const m of this.machines) {
      const { x, y, width:w, height:h } = m;
      if (m.name === 'belt') {
        g.fillStyle(0x171820).fillRect(x, y, w, h);
        const speed = this.belt(x, y);
        for (let i = (32 + this.time * speed / 1000 % 32) % 32; i < w - 24; i += 32) {
          g.fillStyle(0x454451).fillRect(x + i, y + 4, 27, h - 8);
          const cx = x + i + 14;
          g.lineStyle(3, 0xb09b69).lineBetween(cx - Math.sign(speed) * 6, y + 23, cx, y + 32)
            .lineBetween(cx, y + 32, cx - Math.sign(speed) * 6, y + 41);
        }
      } else if (m.name === 'saw') {
        const cx = x + w / 2;
        const cy = y + h / 2;
        g.fillStyle(0x831d19).fillRect(x, y, w, h);
        g.fillStyle(0xc8c9bc).fillCircle(cx, cy, 25);
        for (let i = 0; i < 14; i++) {
          const t = i * Math.PI / 7 + this.time * 0.008;
          g.fillTriangle(cx, cy, cx + Math.cos(t) * 34, cy + Math.sin(t) * 34,
            cx + Math.cos(t + 0.4) * 25, cy + Math.sin(t + 0.4) * 25);
        }
        g.fillStyle(0x50302b).fillCircle(cx, cy, 9);
        this.damage(m, 3);
      } else if (m.name === 'steam') {
        const t = (this.time + x * 7) % 3600;
        g.fillStyle(0x15141a).fillRect(x, y, w, h);
        for (let i = 6; i < h; i += 10) g.fillStyle(t > 1850 ? 0xe76625 : 0x64565b).fillRect(x + 5, y + i, w - 10, 4);
        if (t > 2600) {
          for (let i = 0; i < 24; i++) {
            const f = (t / 450 + i * 0.17) % 1;
            air.fillStyle(0xfaf2e6, 0.26 * (1 - f)).fillCircle(x + w / 2 + Math.sin(i * 42) * 28,
              y + h - f * 174, 13 + 19 * f);
          }
          this.damage(m, 2);
        }
      }
    }
  }
}
