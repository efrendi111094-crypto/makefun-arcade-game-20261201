// The screenshot scenes behind ?shot=cover|action|boss|over. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the nearest ember, keep clear of ink, dash through a foe that gets too close), so
// the frame is what a short game really looks like and the same seed always gives the same
// frame. The boss and game-over scenes stage their wave first with the world's own spawner,
// then let the autopilot play a few seconds so the frame is alive, not posed.
import { FIELD, PLAYER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 30;
/** How far ahead the autopilot looks for danger, in seconds. */
const HORIZON = 0.5;

/** Danger within `radius` of a point (x, y) at time `t` ahead, from foes and ink. */
function dangerAt(state, x, y, t) {
  let danger = 0;
  for (const e of state.enemies) {
    const ex = e.x + (e.vx || 0) * t;
    const ey = e.y + (e.vy || 0) * t + 20 * t;
    const d = Math.hypot(ex - x, ey - y);
    if (d < e.radius + PLAYER.radius + 46) danger += 1 - d / (e.radius + PLAYER.radius + 46);
  }
  if (state.boss) {
    const d = Math.hypot(state.boss.x - x, state.boss.y - y);
    if (d < state.boss.radius + PLAYER.radius + 50) danger += 2;
  }
  for (const s of state.ink) {
    const d = Math.hypot(s.x + s.vx * t - x, s.y + s.vy * t - y);
    if (d < s.radius + PLAYER.radius + 20) danger += 1;
  }
  return danger;
}

function nearestPickup(state) {
  let best = null;
  let bestD = Infinity;
  for (const k of state.pickups) {
    const d = (k.x - state.player.x) ** 2 + (k.y - state.player.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
}

/**
 * Pick a steering direction: among eight headings, the one that gets closest to the nearest
 * ember without walking into danger. Returns {x, y} and whether to dash.
 */
function autopilot(state) {
  const p = state.player;
  const target = nearestPickup(state);
  const tx = target ? target.x : FIELD.width / 2;
  const ty = target ? target.y : FIELD.height / 2;
  let bestDir = { x: 0, y: 0 };
  let bestScore = -Infinity;
  for (let a = 0; a < 8; a += 1) {
    const ang = (a / 8) * Math.PI * 2;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let score = 0;
    for (let t = SAMPLE; t <= HORIZON; t += SAMPLE) {
      const nx = p.x + dx * PLAYER.speed * t;
      const ny = p.y + dy * PLAYER.speed * t;
      score -= dangerAt(state, nx, ny, t) * 30;
    }
    const dist = Math.hypot(tx - (p.x + dx * 60), ty - (p.y + dy * 60));
    score -= dist * 0.02;
    if (score > bestScore) {
      bestScore = score;
      bestDir = { x: dx, y: dy };
    }
  }
  // Dash through a foe that is right on top of us, if the dash is ready.
  let dash = false;
  if (p.dashCooldown <= 0) {
    for (const e of state.enemies) {
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + PLAYER.radius + 26) {
        dash = true;
        break;
      }
    }
  }
  return { steer: bestDir, dash };
}

function playForward(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const { steer, dash } = autopilot(world.state);
    const p = world.state.player;
    // Aim the dash at the nearest foe when dashing, else at the ember.
    let aimX = p.x + steer.x * 100;
    let aimY = p.y + steer.y * 100;
    if (dash && world.state.enemies.length > 0) {
      let near = world.state.enemies[0];
      for (const e of world.state.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) < Math.hypot(near.x - p.x, near.y - p.y)) near = e;
      }
      aimX = near.x;
      aimY = near.y;
    }
    world.step(STEP, steer, dash, aimX, aimY);
    if (world.state.over) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. cover: wave 3 in full flow. action: wave 4, chain high, power-ups lit.
 * boss: wave 5, the Ink Mother mid-fight. over: a finished run's game-over panel.
 */
export function stageShot(name, world) {
  if (name === 'boss') {
    world.stageWave(5, 8420, 6);
    playForward(world, 3.5);
    return { screen: SCREEN_PLAY, best: 12480 };
  }
  if (name === 'over') {
    world.stageWave(4, 7310, 5);
    playForward(world, 2);
    const s = world.state;
    s.over = true;
    s.player.lives = 0;
    s.wave = 4;
    s.embers = 214;
    s.kills = 63;
    s.maxChain = 7;
    s.grazes = 18;
    s.dashes = 9;
    s.score = 7310;
    return { screen: SCREEN_OVER, best: 7310 };
  }
  if (name === 'action') {
    world.stageWave(4, 18400, 8);
    playForward(world, 3);
    return { screen: SCREEN_PLAY, best: 18400 };
  }
  // cover: wave 3, busy but readable.
  world.stageWave(3, 9200, 6);
  playForward(world, 2.5);
  return { screen: SCREEN_PLAY, best: 12480 };
}
