// What lives in the lagoon: the four ink foes, the boss, the ember kinds and the power-ups.
// This file only names them and their spawn tables; world.js runs them.
import { BOSS, EMBER, ENEMY, POWERUP } from './config.js';

export const KIND_DRIFTER = 'drifter';
export const KIND_DARTER = 'darter';
export const KIND_SPLITTER = 'splitter';
export const KIND_MINI = 'mini';
export const KIND_SPITTER = 'spitter';
export const KIND_BOSS = 'boss';

/** Enemy mix per wave: weights grow toward the nastier foes as the waves climb. */
export function waveMix(wave) {
  const t = Math.min(wave, 15) / 15;
  return [
    { kind: KIND_DRIFTER, weight: 46 - 26 * t },
    { kind: KIND_DARTER, weight: 18 + 22 * t },
    { kind: KIND_SPLITTER, weight: 12 + 16 * t },
    { kind: KIND_SPITTER, weight: wave >= 3 ? 10 + 14 * t : 0 },
  ].filter((e) => e.weight > 0);
}

/** How many foes a wave sends, and how fast they arrive. */
export function wavePlan(wave) {
  const n = Math.min(6 + wave * 2, 34);
  const interval = Math.max(1.15 - wave * 0.055, 0.42);
  const boss = wave % BOSS.spawnEvery === 0;
  return { count: n, interval, boss };
}

/** Ember kinds as a weighted table for pickWeighted. */
export function emberTable() {
  return [
    { kind: 'gold', points: EMBER.gold.points, radius: EMBER.gold.radius, weight: EMBER.gold.weight },
    { kind: 'ruby', points: EMBER.ruby.points, radius: EMBER.ruby.radius, weight: EMBER.ruby.weight },
    { kind: 'sapphire', points: EMBER.sapphire.points, radius: EMBER.sapphire.radius, weight: EMBER.sapphire.weight },
    { kind: 'star', points: EMBER.star.points, radius: EMBER.star.radius, weight: EMBER.star.weight },
  ];
}

export function powerupTable() {
  return [
    { kind: 'magnet', seconds: POWERUP.magnet.seconds, weight: POWERUP.magnet.weight },
    { kind: 'shield', seconds: POWERUP.shield.seconds, weight: POWERUP.shield.weight },
    { kind: 'star', seconds: POWERUP.star.seconds, weight: POWERUP.star.weight },
    { kind: 'freeze', seconds: POWERUP.freeze.seconds, weight: POWERUP.freeze.weight },
    { kind: 'heart', seconds: POWERUP.heart.seconds, weight: POWERUP.heart.weight },
  ];
}

/** Base stats of one enemy kind, with the wave's speed and health scaling applied. */
export function enemyStats(kind, wave) {
  const base = ENEMY[kind];
  const scale = 1 + (wave - 1) * 0.045;
  const hp = kind === KIND_SPLITTER || kind === KIND_SPITTER ? base.hp + (wave >= 9 ? 1 : 0) : base.hp;
  return {
    kind,
    hp,
    radius: base.radius,
    speed: base.speed * scale,
    points: base.points,
    color: base.color,
  };
}
