import Phaser from 'phaser';
import { RoundSetup } from '../types/game';
import { StallScene } from './scenes/StallScene';
import { GameBus } from './systems/GameBus';

/**
 * Creates the Phaser game inside `parent`. The canvas is rendered at device
 * pixel resolution (capped) and CSS-scaled to fit, so text stays crisp on phones.
 */
export function createGame(parent: HTMLElement, bus: GameBus, setup: RoundSetup): Phaser.Game {
  const rect = parent.getBoundingClientRect();
  const dprCap = setup.settings.quality === 'lite' ? 1 : 2;
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  const cssW = Math.max(320, Math.round(rect.width));
  const cssH = Math.max(320, Math.round(rect.height));

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: Math.round(cssW * dpr),
    height: Math.round(cssH * dpr),
    backgroundColor: '#14191F',
    transparent: false,
    antialias: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    input: {
      activePointers: 1,
      windowEvents: true,
    },
    fps: { target: 60, smoothStep: true },
    audio: { noAudio: true }, // all audio goes through soundEngine (Web Audio)
    banner: false,
    scene: [],
  });

  game.scene.add('StallScene', StallScene, true, { setup, bus });
  return game;
}
