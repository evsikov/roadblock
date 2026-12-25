export class TouchControls {
  constructor(scene) {
    this.scene = scene;
    this.root = document.querySelector('#controls');
    this.stick = this.root.querySelector('#stick');
    this.pause = this.root.querySelector('#pause');
    this.weapons = this.root.querySelectorAll('[data-weapon]');
    this.root.hidden = false;
    this.updateWeapon();
    this.reset();

    const controller = new AbortController();
    const options = { signal: controller.signal };
    this.root.addEventListener('pointerdown', event => {
      if (event.button !== 0 || scene.isGameOver || scene.levelTransitioning) return;
      const button = event.target.closest('button');
      if (button === this.pause) return scene.togglePause();
      if (scene.isPaused) return;

      if (this.stick.contains(event.target) && this.moveId == null) {
        this.moveId = event.pointerId;
        this.stick.setPointerCapture(event.pointerId);
        this.move(event);
      } else if (button?.id === 'dodge' && this.dodgeId == null) {
        this.dodgeId = event.pointerId;
        button.setPointerCapture(event.pointerId);
        scene.startProne();
      } else if (button?.id === 'attack') {
        scene.shoot();
      } else if (button?.dataset.weapon) {
        scene.selectWeapon(button.dataset.weapon);
      }
    }, options);
    this.stick.addEventListener('pointermove', event => {
      if (event.pointerId === this.moveId) this.move(event);
    }, options);
    const release = event => {
      if (event.pointerId === this.moveId) this.center();
      if (event.pointerId === this.dodgeId) this.releaseDodge();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.root.addEventListener(type, release, options);
    }
    scene.events.once('shutdown', () => {
      controller.abort();
      this.reset();
      this.root.hidden = true;
    });
  }

  updateWeapon() {
    for (const button of this.weapons) {
      button.setAttribute('aria-pressed', button.dataset.weapon === this.scene.currentWeapon);
    }
  }

  reset() {
    this.center();
    this.releaseDodge();
    this.pause.textContent = this.scene.isPaused ? 'Resume' : 'Pause';
  }

  releaseDodge() {
    if (this.dodgeId != null && this.scene.dodge) this.scene.dodge.held = false;
    this.dodgeId = null;
  }

  center() {
    this.moveId = null;
    this.x = this.y = 0;
    this.stick.firstElementChild.style.transform = '';
  }

  move(event) {
    const { left, top, width } = this.stick.getBoundingClientRect();
    const dx = event.clientX - left - width / 2;
    const dy = event.clientY - top - width / 2;
    const distance = Math.hypot(dx, dy);
    const scale = width * 0.28 / Math.max(distance, width * 0.28);
    this.stick.firstElementChild.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;

    // A small neutral zone and eight directions, matching keyboard movement.
    const threshold = Math.max(width * 0.08, distance * Math.sin(Math.PI / 8));
    this.x = Math.abs(dx) > threshold ? Math.sign(dx) : 0;
    this.y = Math.abs(dy) > threshold ? Math.sign(dy) : 0;
  }
}
