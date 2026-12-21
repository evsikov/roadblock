// One clock for collision, input and poses. Releasing X never skips directly
// from the descent to the middle of a get-up animation.
const READY = 160;
const TAP_DURATION = 380;
const RISE = 320;
const KICK_IMPACT = 90;

export class GroundDodge {
  constructor(scene) {
    this.scene = scene;
    this.weapon = scene.currentWeapon;
    this.motion = 'player_motion_' + (this.weapon === 'gun' ? 'pistol' : this.weapon);
    this.row = { fists: 0, gun: 4, shotgun: 8 }[this.weapon];
    this.age = 0;
    this.held = true;
    this.rising = 0;
    this.attack = null;
    this.queuedUntil = -1;
    this.bonusUntil = -1;
    this.kickCooldown = 0;
    scene.player.anims.stop();
    this.draw();
  }

  get protected() {
    return this.age >= 80 && this.rising < 55;
  }

  queueAttack() {
    if (this.rising) return;
    this.queuedUntil = Math.max(READY, this.age) + 145;
    // A counter queued during the ascent fires as the wolf passes overhead.
    const hunter = this.scene.arenaBoss?.actor;
    this.incoming = hunter?.state === 'jump' && !hunter.leap.resolved ? hunter :
      this.scene.werewolves.find(w => w.state === 'jump' && !w.leap.resolved);
  }

  evade() {
    if (this.age > 200 || this.bonusUntil >= 0) return;
    this.bonusUntil = this.age + 420;
    this.scene.focusRemaining = 150;
    playRush(this.scene.sound);
  }

  // Advance before enemy contact, resolve attacks after contact. A buffered
  // shot on the same frame as a perfect dodge earns the bonus too.
  advance(delta) {
    this.age += delta;
    if (this.rising) this.rising += delta;
    if (this.rising >= RISE) {
      this.scene.dodge = null;
      this.scene.setIdlePlayerTexture();
    }
  }

  act() {
    const scene = this.scene;
    if (this.incoming) {
      if (!this.incoming.active || this.incoming.state !== 'jump') {
        this.queuedUntil = -1;
        this.incoming = null;
      } else if (this.incoming.leap.resolved) {
        this.incoming = null;
      } else {
        this.queuedUntil = Math.max(this.queuedUntil, this.age + 145);
      }
    }
    const kick = this.weapon === 'fists';
    const available = kick ? this.age >= this.kickCooldown : scene.canShoot;
    if (!this.incoming && !this.attack && this.age >= READY && this.age <= this.queuedUntil && available) {
      this.queuedUntil = -1;
      if (kick) {
        this.kickCooldown = this.age + 360;
        this.attack = { start: this.age, duration: 250, hit: false };
      } else if (scene.fireWeapon(true, this.multiplier())) {
        this.attack = { start: this.age, duration: this.weapon === 'gun' ? 155 : 230 };
        this.bonusUntil = -1;
      }
    }
    if (this.attack) {
      const t = this.age - this.attack.start;
      if (kick && !this.attack.hit && t >= KICK_IMPACT) {
        this.attack.hit = true;
        scene.kickUp(this.multiplier());
        this.bonusUntil = -1;
      }
      if (t >= this.attack.duration) this.attack = null;
    }
    if (!this.held && !this.rising && !this.attack && this.age >= TAP_DURATION && this.age > this.queuedUntil) {
      this.rising = 1;
    }
    this.draw();
  }

  multiplier() {
    return this.age <= this.bonusUntil ? 1.5 : 1;
  }

  draw() {
    const player = this.scene.player;
    const row = this.row;
    const pose = (atlas, frame, shift = 0) => {
      if (player.texture.key !== atlas || player.frame.name !== frame) {
        player.setTexture(atlas, frame);
      }
      // Preserve the shoulder contact while the legs curl toward the torso.
      player.setOrigin((96 + (player.flipX ? -shift : shift)) / 192, 90 / 128);
    };
    const counter = (frame, shift) => pose('ground_counter', row + frame, shift);
    const recovery = (frame, shift) => pose('ground_recovery', row + frame, shift);
    const motion = frame => pose(this.motion, frame);

    if (this.rising) {
      const t = this.rising;
      if (row === 0) {
        if (t < 50) recovery(3);
        else motion('side_getup_prone_' + Math.min(5, 1 + Math.floor((t - 50) / 54)));
      } else if (t < 55) counter(3);
      else if (t < 210) recovery(1 + Math.floor((t - 55) / 52));
      else motion(t < 270 ? 'side_getup_prone_4' : 'side_getup_prone_5');
    } else if (this.age < READY) {
      if (this.age < 112) motion('side_prone_' + (this.age < 36 ? 0 : this.age < 76 ? 1 : 2));
      else if (row) counter(3);
      else recovery(3);
    } else if (this.attack) {
      const t = this.age - this.attack.start;
      if (row) {
        if (t < 32) counter(0);
        else if (t < this.attack.duration * 0.62) counter(1);
        else counter(2);
      } else if (t < 32) recovery(0);
      else if (t < 60) counter(1, 6);
      else if (t < KICK_IMPACT) recovery(1, 6);
      else if (t < 135) counter(2, 11);
      else if (t < 175) recovery(2, 10);
      else if (t < 215) counter(3, 5);
      else recovery(0);
    } else {
      counter(0);
      // Raise the shoulders one pixel at the peak of each breath.
      const breath = (1 - Math.cos((this.age - READY) * Math.PI / 900)) / 2;
      player.setOrigin(0.5, (90 + breath) / 128);
    }
  }
}

function playRush(sound) {
  const ctx = sound.context;
  if (!ctx || !sound.destination) return;
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.24), ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  source.buffer = noise;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2400, now);
  filter.frequency.exponentialRampToValueAtTime(230, now + 0.22);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.4, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
  source.connect(filter).connect(gain).connect(sound.destination);
  source.start();
}
