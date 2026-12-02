// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The lagoon slides from golden day through dusk to deep night as the waves climb,
// and the lantern glow grows with it. Canvas shapes and text only — no image files.
import { FIELD, FONT, PALETTE, PLAYER } from './config.js';
import {
  KIND_BOSS, KIND_DARTER, KIND_DRIFTER, KIND_MINI, KIND_SPITTER, KIND_SPLITTER,
} from './entities.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function hexRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)},${Math.round(ca[1] + (cb[1] - ca[1]) * t)},${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

function skyColors(darkness) {
  if (darkness < 0.5) return { sky: mix(PALETTE.skyDay, PALETTE.skyDusk, darkness * 2), water: mix(PALETTE.waterDay, PALETTE.waterDusk, darkness * 2) };
  return { sky: mix(PALETTE.skyDusk, PALETTE.skyNight, (darkness - 0.5) * 2), water: mix(PALETTE.waterDusk, PALETTE.waterNight, (darkness - 0.5) * 2) };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = 700) {
    const key = `${weight}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function heart(x, y, size, filled) {
    context.save();
    context.translate(x, y);
    context.scale(size / 16, size / 16);
    context.beginPath();
    context.moveTo(0, 5);
    context.bezierCurveTo(-11, -4, -6, -12, 0, -6);
    context.bezierCurveTo(6, -12, 11, -4, 0, 5);
    context.closePath();
    context.fillStyle = filled ? PALETTE.heart : 'rgba(255,93,143,0.25)';
    context.fill();
    context.restore();
  }

  function drawLagoon(state, time) {
    const { sky, water } = skyColors(state.darkness);
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, sky);
    g.addColorStop(0.28, water);
    g.addColorStop(1, water);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun or moon, sinking as the night deepens.
    const sunY = 70 + state.darkness * 130;
    const sunX = FIELD.width - 170;
    context.save();
    context.globalAlpha = 0.9 - state.darkness * 0.35;
    const glow = context.createRadialGradient(sunX, sunY, 10, sunX, sunY, 120);
    glow.addColorStop(0, 'rgba(255, 240, 180, 0.9)');
    glow.addColorStop(1, 'rgba(255, 240, 180, 0)');
    context.fillStyle = glow;
    context.fillRect(sunX - 130, sunY - 130, 260, 260);
    circle(sunX, sunY, 34, state.darkness > 0.6 ? '#f4f1de' : '#ffdf6b');
    context.restore();
    // Stars come out at night.
    if (state.darkness > 0.45) {
      context.save();
      context.globalAlpha = (state.darkness - 0.45) * 1.6;
      for (let i = 0; i < 40; i += 1) {
        const sx = ((i * 317) % FIELD.width) + 10;
        const sy = ((i * 173) % 200) + 16;
        const tw = 0.5 + 0.5 * Math.sin(time * 2 + i);
        context.globalAlpha = ((state.darkness - 0.45) * 1.6) * tw;
        circle(sx, sy, 1.6, '#fff8e7');
      }
      context.restore();
    }
    // Light rays through the water.
    context.save();
    context.globalAlpha = 0.10;
    context.fillStyle = '#fff8e7';
    for (let i = 0; i < 5; i += 1) {
      const rx = 180 + i * 230 + Math.sin(time * 0.4 + i) * 18;
      context.beginPath();
      context.moveTo(rx, FIELD.hudHeight);
      context.lineTo(rx + 60, FIELD.hudHeight);
      context.lineTo(rx + 150, FIELD.height);
      context.lineTo(rx + 40, FIELD.height);
      context.closePath();
      context.fill();
    }
    context.restore();
    // Sandy reef floor with corals and shells.
    context.fillStyle = PALETTE.sand;
    context.beginPath();
    context.moveTo(0, FIELD.height - 46);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.height - 46 + Math.sin(x * 0.01 + 2) * 8);
    }
    context.lineTo(FIELD.width, FIELD.height);
    context.lineTo(0, FIELD.height);
    context.closePath();
    context.fill();
    for (let i = 0; i < 9; i += 1) {
      const cx = 60 + i * 140;
      const ch = 26 + ((i * 37) % 26);
      context.fillStyle = i % 2 ? '#ff8fa3' : '#3fd2c0';
      context.beginPath();
      context.moveTo(cx - 12, FIELD.height - 40);
      context.quadraticCurveTo(cx, FIELD.height - 40 - ch, cx + 12, FIELD.height - 40);
      context.closePath();
      context.fill();
    }
  }

  function drawEmber(k, time) {
    const bob = Math.sin(k.bob) * 3;
    const colors = { gold: '#ffd166', ruby: '#ff5d8f', sapphire: '#6ec6ff', star: '#fff3c4' };
    const color = colors[k.kind] || '#ffd166';
    context.save();
    context.globalAlpha = k.life < 3 ? 0.4 + 0.6 * Math.abs(Math.sin(time * 6)) : 1;
    const glow = context.createRadialGradient(k.x, k.y + bob, 2, k.x, k.y + bob, k.radius + 14);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    context.globalAlpha *= 0.55;
    context.fillStyle = glow;
    context.fillRect(k.x - k.radius - 16, k.y + bob - k.radius - 16, (k.radius + 16) * 2, (k.radius + 16) * 2);
    context.globalAlpha = 1;
    if (k.kind === 'star') {
      context.fillStyle = color;
      context.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? k.radius + 3 : (k.radius + 3) * 0.45;
        const px = k.x + Math.cos(a) * r;
        const py = k.y + bob + Math.sin(a) * r;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
    } else {
      circle(k.x, k.y + bob, k.radius, color);
      circle(k.x - k.radius * 0.3, k.y + bob - k.radius * 0.3, k.radius * 0.35, 'rgba(255,255,255,0.85)');
    }
    context.restore();
  }

  function drawPowerup(u) {
    const bob = Math.sin(u.bob) * 3;
    const labels = { magnet: '🧲', shield: '🛡', star: '★', freeze: '❄', heart: '♥' };
    const colors = { magnet: '#ff9f1c', shield: '#7df9ff', star: '#ffe66d', freeze: '#a5f3fc', heart: '#ff5d8f' };
    circle(u.x, u.y + bob, 18, 'rgba(16,24,64,0.75)');
    context.strokeStyle = colors[u.kind];
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(u.x, u.y + bob, 18, 0, Math.PI * 2);
    context.stroke();
    text(labels[u.kind], u.x, u.y + bob + 8, 20, colors[u.kind], 'center');
  }

  function drawEnemy(e, time) {
    context.save();
    if (e.flash > 0) context.globalAlpha = 0.6;
    const wob = Math.sin(e.phase * 4) * 2;
    if (e.kind === KIND_DRIFTER) {
      circle(e.x, e.y + wob, e.radius, e.color);
      circle(e.x - 6, e.y - 5 + wob, 4, '#fff');
      circle(e.x + 6, e.y - 5 + wob, 4, '#fff');
      circle(e.x - 6, e.y - 5 + wob, 2, '#2b2d42');
      circle(e.x + 6, e.y - 5 + wob, 2, '#2b2d42');
    } else if (e.kind === KIND_DARTER) {
      const a = Math.atan2(e.vy || 0, e.vx || 0);
      context.translate(e.x, e.y);
      context.rotate(Math.sin(e.phase * 2) * 0.3);
      context.fillStyle = e.color;
      context.beginPath();
      context.moveTo(e.radius + 6, 0);
      context.lineTo(-e.radius, -e.radius * 0.8);
      context.lineTo(-e.radius * 0.4, 0);
      context.lineTo(-e.radius, e.radius * 0.8);
      context.closePath();
      context.fill();
      circle(2, 0, 4, '#fff');
    } else if (e.kind === KIND_SPLITTER || e.kind === KIND_MINI) {
      circle(e.x, e.y + wob, e.radius, e.color);
      context.strokeStyle = 'rgba(255,255,255,0.7)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(e.x, e.y + wob, e.radius * 0.55, 0, Math.PI * 2);
      context.stroke();
      circle(e.x - 5, e.y - 3 + wob, 2.5, '#0d2b4d');
      circle(e.x + 5, e.y - 3 + wob, 2.5, '#0d2b4d');
    } else if (e.kind === KIND_SPITTER) {
      circle(e.x, e.y + wob, e.radius, e.color);
      circle(e.x, e.y + wob, e.radius * 0.55, '#5b2a86');
      circle(e.x - 6, e.y - 4 + wob, 3, '#fff');
      circle(e.x + 6, e.y - 4 + wob, 3, '#fff');
    }
    context.restore();
  }

  function drawBoss(b, time) {
    context.save();
    const pulse = 1 + Math.sin(b.phase * 3) * 0.04;
    context.translate(b.x, b.y);
    context.scale(pulse, pulse);
    if (b.telegraph > 0) {
      context.globalAlpha = 0.35 + 0.3 * Math.sin(time * 18);
      circle(0, 0, b.radius + 26, '#ff5d5d');
      context.globalAlpha = 1;
    }
    // Tentacles.
    context.strokeStyle = '#241f3a';
    context.lineWidth = 12;
    context.lineCap = 'round';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2 + Math.sin(b.phase + i) * 0.25;
      context.beginPath();
      context.moveTo(Math.cos(a) * b.radius * 0.5, Math.sin(a) * b.radius * 0.5);
      context.quadraticCurveTo(
        Math.cos(a) * (b.radius + 26), Math.sin(a) * (b.radius + 26) + Math.sin(b.phase * 2 + i) * 10,
        Math.cos(a) * (b.radius + 44), Math.sin(a) * (b.radius + 44),
      );
      context.stroke();
    }
    if (b.flash > 0) context.globalAlpha = 0.65;
    circle(0, 0, b.radius, '#2b2d42');
    circle(0, 0, b.radius * 0.8, '#3d335c');
    context.globalAlpha = 1;
    // Three glaring eyes.
    for (const [ex, ey] of [[-26, -12], [0, -20], [26, -12]]) {
      circle(ex, ey, 12, '#fff');
      circle(ex, ey, 6, '#ff2e63');
      circle(ex, ey, 2.5, '#1a1a2e');
    }
    context.fillStyle = '#ff2e63';
    context.beginPath();
    context.moveTo(-18, 26);
    context.quadraticCurveTo(0, 14, 18, 26);
    context.quadraticCurveTo(0, 38, -18, 26);
    context.fill();
    context.restore();
  }

  function drawPlayer(p, time) {
    context.save();
    if (p.invuln > 0 && p.dashTime <= 0 && Math.floor(time * 10) % 2 === 0) context.globalAlpha = 0.35;
    // Lantern glow — brighter as the night deepens.
    const glowR = 64 + (p.star > 0 ? 26 : 0);
    const glow = context.createRadialGradient(p.x, p.y, 6, p.x, p.y, glowR);
    glow.addColorStop(0, 'rgba(255, 230, 109, 0.55)');
    glow.addColorStop(1, 'rgba(255, 230, 109, 0)');
    context.fillStyle = glow;
    context.fillRect(p.x - glowR, p.y - glowR, glowR * 2, glowR * 2);
    if (p.shield) {
      context.strokeStyle = 'rgba(125, 249, 255, 0.9)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 12, 0, Math.PI * 2);
      context.stroke();
    }
    // Little wings.
    const flap = Math.sin(time * 22) * 0.5;
    context.fillStyle = 'rgba(255, 243, 196, 0.9)';
    context.beginPath();
    context.ellipse(p.x - 14, p.y - 6 + flap * 6, 12, 5, -0.6 + flap * 0.2, 0, Math.PI * 2);
    context.ellipse(p.x + 14, p.y - 6 - flap * 6, 12, 5, 0.6 - flap * 0.2, 0, Math.PI * 2);
    context.fill();
    // Lantern body.
    circle(p.x, p.y, PLAYER.radius, PALETTE.player);
    circle(p.x, p.y, PLAYER.radius * 0.62, PALETTE.playerCore);
    circle(p.x - 5, p.y - 3, 3, '#2b2d42');
    circle(p.x + 5, p.y - 3, 3, '#2b2d42');
    context.strokeStyle = '#2b2d42';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.x, p.y + 2, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    context.stroke();
    context.restore();
  }

  function drawHud(state, best) {
    const p = state.player;
    // Top bar.
    context.fillStyle = 'rgba(10, 16, 48, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.hudHeight);
    // Lives top-left.
    for (let i = 0; i < 5; i += 1) heart(30 + i * 30, 32, 22, i < p.lives);
    text('LIVES', 30, 58, 11, PALETTE.muted, 'left', 600);
    // Score top-centre.
    text(`SCORE  ${state.score.toLocaleString('en-US')}`, FIELD.width / 2, 34, 30, PALETTE.text, 'center');
    text(`BEST  ${Math.max(best, state.score).toLocaleString('en-US')}`, FIELD.width / 2, 56, 13, PALETTE.muted, 'center', 600);
    // Wave top-right.
    text(`WAVE ${Math.max(state.wave, 1)}`, FIELD.width - 30, 34, 26, PALETTE.text, 'right');
    text(state.waveState === 'banner' ? 'GET READY' : `${state.enemies.length + state.spawnQueue} FOES LEFT`, FIELD.width - 30, 56, 13, PALETTE.muted, 'right', 600);
    // Chain meter under the score.
    const chainW = 180;
    const cx = FIELD.width / 2 - chainW / 2;
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.fillRect(cx, 64, chainW, 7);
    context.fillStyle = state.chain >= 4 ? '#ff9f1c' : '#ffd166';
    context.fillRect(cx, 64, chainW * (state.chainTimer / 4), 7);
    if (state.chain > 1) text(`CHAIN x${state.chain}`, FIELD.width / 2, 88, 15, '#ff9f1c', 'center');
    // Power-up chips, left under the lives.
    let chipX = 30;
    const chips = [];
    if (p.magnet > 0) chips.push(['MAGNET', Math.ceil(p.magnet)]);
    if (p.star > 0) chips.push(['2x SCORE', Math.ceil(p.star)]);
    if (p.freeze > 0) chips.push(['FREEZE', Math.ceil(p.freeze)]);
    if (p.shield) chips.push(['SHIELD', '']);
    for (const [label, secs] of chips) {
      const w = 92;
      context.fillStyle = 'rgba(16,24,64,0.7)';
      context.fillRect(chipX, 68, w, 22);
      context.strokeStyle = '#7df9ff';
      context.lineWidth = 1.5;
      context.strokeRect(chipX, 68, w, 22);
      text(`${label}${secs === '' ? '' : ` ${secs}s`}`, chipX + w / 2, 84, 12, '#7df9ff', 'center', 600);
      chipX += w + 8;
    }
    // Dash cooldown, bottom centre.
    const dashW = 120;
    const dashFrac = p.dashCooldown <= 0 ? 1 : 1 - p.dashCooldown / 1.1;
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.fillRect(FIELD.width / 2 - dashW / 2, FIELD.height - 18, dashW, 6);
    context.fillStyle = dashFrac >= 1 ? '#7df9ff' : '#8b93a3';
    context.fillRect(FIELD.width / 2 - dashW / 2, FIELD.height - 18, dashW * dashFrac, 6);
    text(dashFrac >= 1 ? 'DASH READY — CLICK / SPACE' : 'DASH…', FIELD.width / 2, FIELD.height - 26, 11, PALETTE.muted, 'center', 600);
    // Boss health bar, below the chain meter so nothing overlaps.
    if (state.boss) {
      const b = state.boss;
      const bw = 420;
      context.fillStyle = 'rgba(10,16,48,0.6)';
      context.fillRect(FIELD.width / 2 - bw / 2, 122, bw, 16);
      context.fillStyle = '#ff2e63';
      context.fillRect(FIELD.width / 2 - bw / 2, 122, bw * Math.max(b.hp / b.maxHp, 0), 16);
      context.strokeStyle = '#ffd166';
      context.lineWidth = 2;
      context.strokeRect(FIELD.width / 2 - bw / 2, 122, bw, 16);
      text('THE INK MOTHER', FIELD.width / 2, 116, 14, '#ff8fa3', 'center');
    }
  }

  function drawBanner(state) {
    if (state.waveState !== 'banner') return;
    const wave = state.wave + 1;
    context.save();
    context.globalAlpha = Math.min(1, (1.7 - state.waveTimer) * 2);
    text(`WAVE ${wave}`, FIELD.width / 2, 300, 64, PALETTE.text, 'center', 900);
    const bossWave = wave % 5 === 0;
    text(
      bossWave ? 'THE INK MOTHER AWAKENS — DASH THROUGH HER MINIONS!' : 'CATCH EMBERS · DODGE THE INK · CHAIN x8',
      FIELD.width / 2, 348, 20, bossWave ? '#ff8fa3' : PALETTE.muted, 'center', 600,
    );
    context.restore();
  }

  function panel(x, y, w, h) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, w, h);
  }

  function drawTitle(state, best) {
    context.fillStyle = 'rgba(10, 16, 48, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('EMBER TIDE', FIELD.width / 2, 190, 84, '#ffd166', 'center', 900);
    text('A LANTERN-FIREFLY ARCADE · CATCH THE LIGHT, DODGE THE INK', FIELD.width / 2, 232, 19, PALETTE.text, 'center', 600);
    panel(FIELD.width / 2 - 330, 268, 660, 218);
    const lines = [
      ['MOVE', 'WASD / ARROWS — swim the lagoon'],
      ['DASH', 'CLICK or SPACE — dash through foes to smash them'],
      ['CATCH', 'Embers build your CHAIN up to x8 — a hit resets it'],
      ['RISK', 'Graze a foe for +5 BRAVE — point-blank kills pay more'],
      ['SURVIVE', '3 lives · a boss every 5 waves · 15 waves, then endless'],
    ];
    lines.forEach(([head, body], i) => {
      text(head, FIELD.width / 2 - 300, 306 + i * 36, 16, '#7df9ff', 'left');
      text(body, FIELD.width / 2 - 196, 306 + i * 36, 16, PALETTE.text, 'left', 500);
    });
    if (best > 0) text(`BEST SCORE  ${best.toLocaleString('en-US')}`, FIELD.width / 2, 530, 20, '#ffd166', 'center');
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) text('PRESS ENTER OR CLICK TO PLAY', FIELD.width / 2, 580, 22, PALETTE.text, 'center');
    text('M mute · P pause · 4 ink foes · 5 power-ups · 1 lantern', FIELD.width / 2, 640, 14, PALETTE.muted, 'center', 500);
  }

  function drawPaused() {
    context.fillStyle = 'rgba(10, 16, 48, 0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, 340, 56, PALETTE.text, 'center', 900);
    text('P or ESC to resume · M to mute', FIELD.width / 2, 386, 18, PALETTE.muted, 'center', 500);
  }

  function drawOver(state, best) {
    context.fillStyle = 'rgba(10, 16, 48, 0.62)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 320, 130, 640, 420);
    text('GAME OVER', FIELD.width / 2, 196, 56, '#ff5d5d', 'center', 900);
    text(`FINAL SCORE  ${state.score.toLocaleString('en-US')}`, FIELD.width / 2, 252, 30, PALETTE.text, 'center');
    text(
      state.score >= best && state.score > 0 ? '★ NEW BEST! ★' : `BEST  ${best.toLocaleString('en-US')}`,
      FIELD.width / 2, 286, 18, '#ffd166', 'center',
    );
    const rows = [
      ['WAVE REACHED', String(Math.max(state.wave, 1))],
      ['EMBERS CAUGHT', String(state.embers)],
      ['FOES SMASHED', String(state.kills)],
      ['BEST CHAIN', `x${state.maxChain}`],
      ['BRAVE GRAZES', String(state.grazes)],
      ['DASHES', String(state.dashes)],
    ];
    rows.forEach(([label, value], i) => {
      const y = 330 + i * 30;
      text(label, FIELD.width / 2 - 220, y, 16, PALETTE.muted, 'left', 600);
      text(value, FIELD.width / 2 + 220, y, 16, PALETTE.text, 'right');
    });
    text('PRESS ENTER TO PLAY AGAIN', FIELD.width / 2, 526, 20, PALETTE.text, 'center');
  }

  function draw(state, screen, best) {
    resize();
    const time = state.time;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0d1230';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);

    drawLagoon(state, time);
    for (const k of state.pickups) drawEmber(k, time);
    for (const u of state.powerups) drawPowerup(u);
    for (const s of state.ink) {
      circle(s.x, s.y, s.radius, '#241f3a');
      circle(s.x - 2, s.y - 2, s.radius * 0.45, '#5b2a86');
    }
    for (const e of state.enemies) drawEnemy(e, time);
    if (state.boss) drawBoss(state.boss, time);
    for (const b of state.bullets) {
      circle(b.x, b.y, 5, '#ffe66d');
      circle(b.x, b.y, 2.5, '#fff3c4');
    }
    drawPlayer(state.player, time);
    for (const pt of state.particles) {
      context.globalAlpha = Math.max(pt.life / pt.max, 0);
      circle(pt.x, pt.y, pt.size, pt.color);
    }
    context.globalAlpha = 1;
    for (const f of state.floats) {
      context.globalAlpha = Math.min(1, f.life / 0.4);
      text(f.text, f.x, f.y, 17, f.color, 'center');
    }
    context.globalAlpha = 1;

    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state, best);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, resize, view };
}
