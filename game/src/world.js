// The simulation: Pip the lantern-firefly, the ink foes, the embers, the waves and the boss.
// One fixed step at a time; rendering and input never touch these numbers directly.
import {
  BOSS, CHAIN, EMBER, FIELD, PLAYER, POOL, POWERUP, STEP, WAVE_CLEAR_BONUS, WAVES,
} from './config.js';
import { pickWeighted } from './random.js';
import {
  KIND_BOSS, KIND_DARTER, KIND_DRIFTER, KIND_MINI, KIND_SPITTER, KIND_SPLITTER,
  emberTable, enemyStats, powerupTable, waveMix, wavePlan,
} from './entities.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_BOSS = 8;
export const EVENT_POWERUP = 16;

const BANNER_SECONDS = 1.7;
const GRAZE_POINTS = 5;
const DASH_KILL_POINTS = 25;

function blankPlayer() {
  return {
    x: FIELD.width / 2, y: FIELD.height - 120, vx: 0, vy: 0, angle: -Math.PI / 2,
    lives: PLAYER.lives, invuln: 0, dashTime: 0, dashCooldown: 0, dashX: 0, dashY: 0,
    fireTimer: 0, shield: false, magnet: 0, star: 0, freeze: 0,
  };
}

export function createWorld(random, audio) {
  const state = {
    player: blankPlayer(),
    enemies: [], bullets: [], ink: [], pickups: [], powerups: [], particles: [], floats: [],
    score: 0, chain: 1, chainTimer: 0, maxChain: 1,
    wave: 0, waveState: 'banner', waveTimer: BANNER_SECONDS, spawnQueue: 0, spawnTimer: 0,
    boss: null, bossMinionTimer: 0, bossBurstTimer: 0,
    embers: 0, kills: 0, grazes: 0, dashes: 0,
    time: 0, shake: 0, over: false, started: false,
    darkness: 0,
  };

  function addFloat(x, y, text, color) {
    if (state.floats.length >= POOL.floats) state.floats.shift();
    state.floats.push({ x, y, text, color, life: 0.9 });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= POOL.particles) state.particles.shift();
      const a = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + random() * 0.4, max: 0.9, color, size: 2 + random() * 3 });
    }
  }

  function spawnPickup(x, y, forcedKind) {
    if (state.pickups.length >= POOL.pickups) return;
    const picked = forcedKind || pickWeighted(random, emberTable());
    state.pickups.push({
      kind: picked.kind, points: picked.points, radius: picked.radius,
      x, y, vy: 26 + random() * 20, bob: random() * Math.PI * 2, life: 14,
    });
  }

  function spawnPowerup(x, y) {
    if (state.powerups.length >= 6) return;
    const picked = pickWeighted(random, powerupTable());
    state.powerups.push({ kind: picked.kind, seconds: picked.seconds, x, y, vy: 34, bob: random() * 6, life: 12 });
  }

  function spawnEnemy(kind, x, y) {
    if (state.enemies.length >= POOL.enemies) return;
    const stats = enemyStats(kind, Math.max(state.wave, 1));
    state.enemies.push({
      ...stats, x, y, vx: 0, vy: 0, phase: random() * Math.PI * 2,
      grazed: false, shootTimer: 1.5 + random() * 1.5, flash: 0,
    });
  }

  function spawnBoss() {
    state.boss = {
      kind: KIND_BOSS, hp: BOSS.hp + (state.wave / BOSS.spawnEvery - 1) * 20,
      maxHp: BOSS.hp + (state.wave / BOSS.spawnEvery - 1) * 20,
      radius: BOSS.radius, speed: BOSS.speed, points: BOSS.points,
      x: FIELD.width / 2, y: 150, vx: 0, vy: 0, phase: 0, flash: 0, grazed: false,
      shootTimer: 2, telegraph: 0,
    };
    state.bossMinionTimer = BOSS.minionInterval;
    state.bossBurstTimer = 4;
    audio.bossRoar();
  }

  function startWave(wave) {
    state.wave = wave;
    const plan = wavePlan(wave);
    state.spawnQueue = plan.count;
    state.spawnTimer = 0.4;
    state.waveState = 'fight';
    state.darkness = Math.min((wave - 1) / (WAVES - 1), 1);
    if (plan.boss) {
      state.bossPending = true;
    }
  }

  function award(points, x, y, label) {
    const mult = state.chain * (state.player.star > 0 ? 2 : 1);
    const gained = points * mult;
    state.score += gained;
    if (x !== undefined) addFloat(x, y, `+${gained}${label ? ` ${label}` : ''}`, '#ffe66d');
    return gained;
  }

  function hurtPlayer() {
    const p = state.player;
    if (p.invuln > 0 || p.dashTime > 0) return false;
    if (p.shield) {
      p.shield = false;
      p.invuln = PLAYER.invulnerable;
      burst(p.x, p.y, '#7df9ff', 18, 260);
      addFloat(p.x, p.y - 30, 'SHIELD!', '#7df9ff');
      audio.hit();
      return false;
    }
    p.lives -= 1;
    p.invuln = PLAYER.invulnerable;
    state.chain = 1;
    state.chainTimer = 0;
    state.shake = 0.35;
    burst(p.x, p.y, '#ff5d5d', 26, 320);
    audio.hit();
    return p.lives <= 0;
  }

  function killEnemy(enemy, byDash) {
    state.kills += 1;
    burst(enemy.x, enemy.y, enemy.color, enemy.kind === KIND_BOSS ? 60 : 14, 260);
    award(byDash ? DASH_KILL_POINTS : enemy.points, enemy.x, enemy.y, byDash ? 'DASH!' : '');
    audio.enemyDown();
    if (enemy.kind === KIND_SPLITTER) {
      spawnEnemy(KIND_MINI, enemy.x - 16, enemy.y);
      spawnEnemy(KIND_MINI, enemy.x + 16, enemy.y);
    }
    if (random() < 0.22) spawnPowerup(enemy.x, enemy.y);
    else if (random() < 0.5) spawnPickup(enemy.x, enemy.y);
    if (enemy.kind === KIND_BOSS) {
      state.boss = null;
      award(BOSS.points, enemy.x, enemy.y, 'BOSS!');
      for (let i = 0; i < 5; i += 1) spawnPickup(enemy.x + (random() - 0.5) * 160, enemy.y + (random() - 0.5) * 80);
    }
  }

  function stepPlayer(dt, steer, dash, aimX, aimY) {
    const p = state.player;
    p.invuln = Math.max(0, p.invuln - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.magnet = Math.max(0, p.magnet - dt);
    p.star = Math.max(0, p.star - dt);
    p.freeze = Math.max(0, p.freeze - dt);
    p.fireTimer -= dt;

    if (dash && p.dashCooldown <= 0 && p.dashTime <= 0) {
      let dx = aimX - p.x;
      let dy = aimY - p.y;
      const len = Math.hypot(dx, dy);
      if (len < 4) {
        dx = Math.cos(p.angle);
        dy = Math.sin(p.angle);
      } else {
        dx /= len;
        dy /= len;
      }
      p.dashX = dx;
      p.dashY = dy;
      p.dashTime = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      p.invuln = Math.max(p.invuln, PLAYER.dashTime + 0.05);
      state.dashes += 1;
      audio.dash();
    }

    if (p.dashTime > 0) {
      p.dashTime -= dt;
      p.x += p.dashX * PLAYER.dashSpeed * dt;
      p.y += p.dashY * PLAYER.dashSpeed * dt;
    } else {
      p.x += steer.x * PLAYER.speed * dt;
      p.y += steer.y * PLAYER.speed * dt;
      if (steer.x !== 0 || steer.y !== 0) p.angle = Math.atan2(steer.y, steer.x);
    }
    const r = PLAYER.radius;
    p.x = Math.min(FIELD.width - r, Math.max(r, p.x));
    p.y = Math.min(FIELD.height - r, Math.max(FIELD.hudHeight + r, p.y));

    // Auto-fire sunbolts at the nearest foe.
    if (p.fireTimer <= 0) {
      let target = null;
      let best = 560 * 560;
      for (const e of state.enemies) {
        const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        if (d < best) { best = d; target = e; }
      }
      if (state.boss) {
        const d = (state.boss.x - p.x) ** 2 + (state.boss.y - p.y) ** 2;
        if (d < best) { best = d; target = state.boss; }
      }
      if (target && state.bullets.length < POOL.bullets) {
        const a = Math.atan2(target.y - p.y, target.x - p.x);
        state.bullets.push({ x: p.x + Math.cos(a) * 22, y: p.y + Math.sin(a) * 22, vx: Math.cos(a) * PLAYER.boltSpeed, vy: Math.sin(a) * PLAYER.boltSpeed, life: 1.1 });
        p.fireTimer = PLAYER.fireInterval;
        audio.shoot();
      } else {
        p.fireTimer = 0.08;
      }
    }
  }

  function stepEnemies(dt) {
    const p = state.player;
    const slow = p.freeze > 0 ? 0.35 : 1;
    for (const e of state.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      e.phase += dt;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (e.kind === KIND_DRIFTER) {
        e.x += (dx / dist) * e.speed * 0.5 * slow * dt + Math.sin(e.phase * 2) * 40 * dt;
        e.y += 26 * slow * dt + Math.cos(e.phase) * 18 * dt;
      } else if (e.kind === KIND_DARTER) {
        e.x += (dx / dist) * e.speed * slow * dt;
        e.y += (dy / dist) * e.speed * slow * dt;
      } else if (e.kind === KIND_SPLITTER || e.kind === KIND_MINI) {
        e.x += (dx / dist) * e.speed * slow * dt + Math.sin(e.phase * 3) * 30 * dt;
        e.y += (dy / dist) * e.speed * 0.7 * slow * dt;
      } else if (e.kind === KIND_SPITTER) {
        const want = 260;
        const toward = dist > want + 30 ? 1 : dist < want - 30 ? -1 : 0;
        e.x += (dx / dist) * e.speed * toward * slow * dt + Math.cos(e.phase) * 26 * dt;
        e.y += (dy / dist) * e.speed * toward * slow * dt;
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && dist < 520) {
          e.shootTimer = 2.2 + random() * 0.8;
          state.ink.push({ x: e.x, y: e.y, vx: (dx / dist) * 210, vy: (dy / dist) * 210, radius: 8, life: 4 });
        }
      }
      // Graze: a near miss pays for risk.
      if (!e.grazed && dist < PLAYER.grazeRadius + e.radius && dist > PLAYER.radius + e.radius + 2) {
        e.grazed = true;
        state.grazes += 1;
        award(GRAZE_POINTS, p.x, p.y - 26, 'BRAVE');
        audio.graze();
      } else if (dist > PLAYER.grazeRadius + e.radius + 40) {
        e.grazed = false;
      }
    }
    // Boss: slow drift, minion spawns, telegraphed ink bursts.
    const b = state.boss;
    if (b) {
      b.flash = Math.max(0, b.flash - dt);
      b.phase += dt;
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const dist = Math.hypot(dx, dy) || 1;
      b.x += (dx / dist) * b.speed * slow * dt + Math.sin(b.phase * 0.8) * 30 * dt;
      b.y += Math.sin(b.phase * 0.5) * 18 * dt;
      b.y = Math.min(300, Math.max(120, b.y));
      state.bossMinionTimer -= dt;
      if (state.bossMinionTimer <= 0) {
        state.bossMinionTimer = BOSS.minionInterval;
        spawnEnemy(random() < 0.5 ? KIND_DARTER : KIND_MINI, b.x - 40, b.y + 50);
        spawnEnemy(random() < 0.5 ? KIND_DARTER : KIND_MINI, b.x + 40, b.y + 50);
      }
      b.telegraph -= dt;
      state.bossBurstTimer -= dt;
      if (state.bossBurstTimer <= 0 && b.telegraph <= 0) {
        b.telegraph = 0.7;
        state.bossBurstTimer = 3.6 + random();
      } else if (b.telegraph > 0 && b.telegraph - dt <= 0) {
        for (let i = 0; i < 10; i += 1) {
          const a = (i / 10) * Math.PI * 2 + b.phase;
          state.ink.push({ x: b.x, y: b.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, radius: 9, life: 5 });
        }
      }
    }
  }

  function stepBullets(dt) {
    const p = state.player;
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.x > FIELD.width || b.y < 0 || b.y > FIELD.height) {
        state.bullets.splice(i, 1);
        continue;
      }
      let hit = false;
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.radius + 6) {
          e.hp -= PLAYER.boltDamage;
          e.flash = 0.12;
          burst(b.x, b.y, '#ffe66d', 4, 140);
          if (e.hp <= 0) {
            killEnemy(e, false);
            state.enemies.splice(j, 1);
          }
          hit = true;
          break;
        }
      }
      if (!hit && state.boss) {
        const boss = state.boss;
        if (Math.hypot(boss.x - b.x, boss.y - b.y) < boss.radius + 6) {
          boss.hp -= PLAYER.boltDamage;
          boss.flash = 0.12;
          burst(b.x, b.y, '#ffe66d', 4, 140);
          if (boss.hp <= 0) killEnemy(boss, false);
          hit = true;
        }
      }
      if (hit) state.bullets.splice(i, 1);
    }
    // Ink shots drift and fade.
    for (let i = state.ink.length - 1; i >= 0; i -= 1) {
      const s = state.ink[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0 || s.x < -20 || s.x > FIELD.width + 20 || s.y < -20 || s.y > FIELD.height + 20) state.ink.splice(i, 1);
    }
  }

  function stepPickups(dt) {
    const p = state.player;
    const magnetRadius = p.magnet > 0 ? 260 : 0;
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const k = state.pickups[i];
      k.bob += dt * 3;
      k.life -= dt;
      const dx = p.x - k.x;
      const dy = p.y - k.y;
      const dist = Math.hypot(dx, dy);
      if (magnetRadius && dist < magnetRadius) {
        k.x += (dx / dist) * 320 * dt;
        k.y += (dy / dist) * 320 * dt;
      } else {
        k.y += k.vy * dt;
        k.x += Math.sin(k.bob) * 14 * dt;
      }
      if (k.life <= 0 || k.y > FIELD.height + 20) {
        state.pickups.splice(i, 1);
        continue;
      }
      if (dist < PLAYER.radius + k.radius + 4) {
        state.embers += 1;
        state.chain = Math.min(state.chain + CHAIN.perPickup, CHAIN.max);
        state.chainTimer = CHAIN.window;
        state.maxChain = Math.max(state.maxChain, state.chain);
        award(k.points, k.x, k.y - 12, state.chain >= 4 ? `x${state.chain}` : '');
        burst(k.x, k.y, '#ffd166', 8, 180);
        audio.pickup(state.chain);
        state.pickups.splice(i, 1);
      }
    }
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const u = state.powerups[i];
      u.bob += dt * 3;
      u.life -= dt;
      u.y += u.vy * dt;
      const dist = Math.hypot(p.x - u.x, p.y - u.y);
      if (u.life <= 0 || u.y > FIELD.height + 20) {
        state.powerups.splice(i, 1);
        continue;
      }
      if (dist < PLAYER.radius + 16) {
        applyPowerup(u);
        state.powerups.splice(i, 1);
      }
    }
  }

  function applyPowerup(u) {
    const p = state.player;
    let label = '';
    if (u.kind === 'magnet') { p.magnet = u.seconds; label = 'MAGNET!'; }
    else if (u.kind === 'shield') { p.shield = true; label = 'SHIELD!'; }
    else if (u.kind === 'star') { p.star = u.seconds; label = 'DOUBLE SCORE!'; }
    else if (u.kind === 'freeze') { p.freeze = u.seconds; label = 'FREEZE!'; }
    else if (u.kind === 'heart') { p.lives = Math.min(p.lives + 1, 5); label = '+1 LIFE!'; }
    state.score += 50;
    addFloat(p.x, p.y - 34, label, '#7df9ff');
    audio.powerup();
    return EVENT_POWERUP;
  }

  function stepCollisions() {
    const p = state.player;
    let events = 0;
    // Dash kills whatever it touches.
    if (p.dashTime > 0) {
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + PLAYER.dashKillRadius) {
          killEnemy(e, true);
          state.enemies.splice(j, 1);
        }
      }
      if (state.boss && Math.hypot(state.boss.x - p.x, state.boss.y - p.y) < state.boss.radius + PLAYER.dashKillRadius) {
        state.boss.hp -= 3;
        state.boss.flash = 0.15;
        if (state.boss.hp <= 0) killEnemy(state.boss, true);
      }
    } else if (p.invuln <= 0) {
      for (const e of state.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + PLAYER.radius - 4) {
          if (hurtPlayer()) events |= EVENT_OVER;
          else events |= EVENT_HIT;
          break;
        }
      }
      if (!(events & EVENT_OVER) && state.boss && Math.hypot(state.boss.x - p.x, state.boss.y - p.y) < state.boss.radius + PLAYER.radius - 6) {
        if (hurtPlayer()) events |= EVENT_OVER;
        else events |= EVENT_HIT;
      }
      for (let i = state.ink.length - 1; i >= 0; i -= 1) {
        const s = state.ink[i];
        if (Math.hypot(s.x - p.x, s.y - p.y) < s.radius + PLAYER.radius - 4) {
          state.ink.splice(i, 1);
          if (hurtPlayer()) events |= EVENT_OVER;
          else events |= EVENT_HIT;
          break;
        }
      }
    }
    return events;
  }

  function stepFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.y -= 42 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    state.shake = Math.max(0, state.shake - dt);
    if (state.chainTimer > 0) {
      state.chainTimer -= dt;
      if (state.chainTimer <= 0) state.chain = 1;
    }
  }

  function stepSpawning(dt) {
    if (state.waveState !== 'fight') return;
    if (state.spawnQueue > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = wavePlan(state.wave).interval * (0.8 + random() * 0.4);
        state.spawnQueue -= 1;
        const kind = pickWeighted(random, waveMix(state.wave)).kind;
        const x = 60 + random() * (FIELD.width - 120);
        spawnEnemy(kind, x, FIELD.hudHeight + 30 + random() * 60);
        // Embers rain in alongside the foes, so there is always something to chase.
        if (random() < 0.75) spawnPickup(80 + random() * (FIELD.width - 160), FIELD.hudHeight + 40 + random() * 120);
        if (state.bossPending && state.spawnQueue <= Math.floor(wavePlan(state.wave).count / 2)) {
          state.bossPending = false;
          spawnBoss();
        }
      }
    }
  }

  function reset() {
    state.player = blankPlayer();
    state.enemies = [];
    state.bullets = [];
    state.ink = [];
    state.pickups = [];
    state.powerups = [];
    state.particles = [];
    state.floats = [];
    state.score = 0;
    state.chain = 1;
    state.chainTimer = 0;
    state.maxChain = 1;
    state.wave = 0;
    state.waveState = 'banner';
    state.waveTimer = BANNER_SECONDS;
    state.spawnQueue = 0;
    state.boss = null;
    state.bossPending = false;
    state.embers = 0;
    state.kills = 0;
    state.grazes = 0;
    state.dashes = 0;
    state.time = 0;
    state.shake = 0;
    state.over = false;
    state.started = true;
    state.darkness = 0;
  }

  function step(dt, steer, dash, aimX, aimY) {
    if (state.over) return 0;
    state.time += dt;
    let events = 0;
    if (state.waveState === 'banner') {
      state.waveTimer -= dt;
      // Pip can already swim during the banner — the lagoon simmers, embers drift, and
      // the player is never frozen while the game says GET READY.
      stepPlayer(dt, steer, dash, aimX, aimY);
      if (random() < dt * 2) spawnPickup(80 + random() * (FIELD.width - 160), FIELD.hudHeight + 40);
      stepPickups(dt);
      stepFx(dt);
      if (state.waveTimer <= 0) {
        startWave(state.wave + 1);
      }
      return events;
    }
    stepPlayer(dt, steer, dash, aimX, aimY);
    stepSpawning(dt);
    stepEnemies(dt);
    stepBullets(dt);
    stepPickups(dt);
    events |= stepCollisions();
    stepFx(dt);
    if (events & EVENT_OVER) {
      state.over = true;
      audio.gameOver();
      return events;
    }
    // Wave clear: the queue is spent, no foes left, boss gone.
    if (state.waveState === 'fight' && state.spawnQueue === 0 && state.enemies.length === 0 && !state.boss) {
      state.score += WAVE_CLEAR_BONUS * state.wave;
      addFloat(FIELD.width / 2, FIELD.height / 2 - 40, `WAVE ${state.wave} CLEAR  +${WAVE_CLEAR_BONUS * state.wave}`, '#7dff9e');
      audio.waveClear();
      state.waveState = 'banner';
      state.waveTimer = BANNER_SECONDS;
      events |= EVENT_WAVE_CLEAR;
    }
    return events;
  }

  return {
    state,
    reset,
    step,
    /** Put the lagoon straight into a wave, using the game's own spawns: for screenshots. */
    stageWave(wave, score, chain) {
      reset();
      state.wave = wave;
      state.waveState = 'fight';
      state.spawnQueue = 0;
      state.score = score;
      state.chain = chain;
      state.maxChain = chain;
      state.chainTimer = CHAIN.window;
      state.darkness = Math.min((wave - 1) / (WAVES - 1), 1);
      state.embers = Math.floor(score / 12);
      state.kills = 18 + wave * 4;
      state.player.lives = 3;
      const mix = waveMix(wave);
      const kinds = [KIND_DRIFTER, KIND_DARTER, KIND_SPLITTER, KIND_SPITTER, KIND_MINI];
      for (let i = 0; i < 12; i += 1) {
        const kind = i < 5 ? kinds[i % kinds.length] : pickWeighted(random, mix).kind;
        spawnEnemy(kind, 90 + random() * (FIELD.width - 180), FIELD.hudHeight + 60 + random() * 380);
      }
      for (let i = 0; i < 14; i += 1) spawnPickup(80 + random() * (FIELD.width - 160), 120 + random() * 420);
      spawnPowerup(300 + random() * 600, 240);
      spawnPowerup(200 + random() * 800, 420);
      state.player.magnet = 6;
      state.player.star = 5;
      if (wave % BOSS.spawnEvery === 0) spawnBoss();
    },
    /** A fresh world for the title screen's attract mode: embers drift, no foes yet. */
    attract() {
      reset();
      state.started = false;
      state.waveState = 'banner';
      state.waveTimer = 999;
      for (let i = 0; i < 14; i += 1) spawnPickup(80 + random() * (FIELD.width - 160), 100 + random() * 480);
      for (let i = 0; i < 3; i += 1) spawnEnemy(KIND_DRIFTER, 200 + i * 380, 220 + i * 60);
    },
  };
}
