import './touch.css';
import * as Phaser from 'phaser';
import { GameScene } from './scenes/GameScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 800,
  height: 600,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  backgroundColor: '#2d2d2d',
  render: {
    roundPixels: true,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false,
    },
  },
  scene: [GameScene],
};

if (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse), (hover: none)').matches) {
  document.body.classList.add('touch');
}

const game = new Phaser.Game(config);
