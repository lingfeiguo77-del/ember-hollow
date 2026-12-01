// Ember Hollow — canvas drawing, the HUD and the screens. Everything decorative
// is a pure function of the seeded world and the game clock, so the same seed
// at the same game time draws the same frame.

import { CFG } from './config.js';
import { actionAvailable, hintFor, liveScore } from './world.js';

const P = CFG.PALETTE;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A deterministic 0..1 wobble from a position, for rock/pine variety.
function wob(x, y, k) {
  const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

function drawGround(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.H);
  g.addColorStop(0, P.grassA);
  g.addColorStop(1, P.grassB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  // Clearing.
  ctx.fillStyle = P.clearing;
  ctx.beginPath();
  ctx.arc(CFG.CAMP.x, CFG.CAMP.y, CFG.CAMP.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = P.clearingEdge;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(CFG.CAMP.x, CFG.CAMP.y, CFG.CAMP.r, 0, Math.PI * 2);
  ctx.stroke();
  // Grass tufts and pebbles, placed once per seed.
  for (const d of s.decor) {
    if (d.pebble) {
      ctx.fillStyle = 'rgba(120,118,110,0.5)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.s * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = P.grassTuft;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.s, d.y - d.s * 2);
      ctx.moveTo(d.x + 1, d.y);
      ctx.lineTo(d.x + d.s, d.y - d.s * 2);
      ctx.stroke();
    }
  }
}

function drawPine(ctx, n) {
  const s = 30 + wob(n.x, n.y, 1) * 10;
  ctx.fillStyle = P.trunk;
  ctx.fillRect(n.x - 3, n.y + s * 0.7, 6, s * 0.3);
  const layers = [
    [P.pineDark, 1.0, 0.55],
    [P.pineMid, 0.78, 0.28],
    [P.pineLight, 0.55, 0.02],
  ];
  for (const [color, w, top] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(n.x, n.y - s + s * top);
    ctx.lineTo(n.x - s * w * 0.62, n.y + s * (top + 0.45));
    ctx.lineTo(n.x + s * w * 0.62, n.y + s * (top + 0.45));
    ctx.closePath();
    ctx.fill();
  }
  if (n.left <= 0) {
    // A spent tree is a stump.
    ctx.fillStyle = P.trunk;
    ctx.beginPath();
    ctx.arc(n.x, n.y + s * 0.55, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, n) {
  const s = 20 + wob(n.x, n.y, 2) * 8;
  ctx.fillStyle = P.rockDark;
  ctx.beginPath();
  ctx.moveTo(n.x - s, n.y + s * 0.4);
  ctx.lineTo(n.x - s * 0.6, n.y - s * 0.55);
  ctx.lineTo(n.x + s * 0.3, n.y - s * 0.75);
  ctx.lineTo(n.x + s * 0.95, n.y - s * 0.1);
  ctx.lineTo(n.x + s * 0.6, n.y + s * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = P.rock;
  ctx.beginPath();
  ctx.moveTo(n.x - s * 0.7, n.y + s * 0.25);
  ctx.lineTo(n.x - s * 0.45, n.y - s * 0.45);
  ctx.lineTo(n.x + s * 0.25, n.y - s * 0.6);
  ctx.lineTo(n.x + s * 0.7, n.y - s * 0.05);
  ctx.lineTo(n.x + s * 0.4, n.y + s * 0.35);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, n) {
  ctx.fillStyle = P.bush;
  for (const [dx, dy, r] of [[-12, 4, 12], [10, 6, 11], [0, -8, 13], [2, 8, 10]]) {
    ctx.beginPath();
    ctx.arc(n.x + dx, n.y + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Red dots: one per charge left.
  for (let i = 0; i < n.left; i++) {
    const a = (i / 3) * Math.PI * 2 + wob(n.x, n.y, 3);
    ctx.fillStyle = P.berry;
    ctx.beginPath();
    ctx.arc(n.x + Math.cos(a) * 10, n.y + Math.sin(a) * 7, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNodes(ctx, s) {
  for (const n of s.nodes) {
    if (n.kind === 'tree') drawPine(ctx, n);
    else if (n.kind === 'rock') drawRock(ctx, n);
    else drawBush(ctx, n);
    // Charge pips under the node.
    ctx.fillStyle = 'rgba(242,232,213,0.75)';
    for (let i = 0; i < n.max; i++) {
      ctx.beginPath();
      ctx.arc(n.x - (n.max - 1) * 5 + i * 10, n.y + 34, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = i < n.left ? 'rgba(242,232,213,0.85)' : 'rgba(242,232,213,0.25)';
      ctx.fill();
    }
  }
  // Gather progress ring around the node being worked.
  if (s.gather) {
    const n = s.gather.node;
    const frac = s.gather.t / CFG.GATHER_TIME;
    ctx.strokeStyle = P.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(n.x, n.y, 42, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawFire(ctx, s) {
  if (!s.fire.built) return;
  const { x, y } = CFG.CAMP;
  const t = s.time;
  // Stone ring.
  ctx.fillStyle = P.stoneRing;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 26, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = P.trunk;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 8);
  ctx.lineTo(x + 14, y - 6);
  ctx.moveTo(x + 14, y + 8);
  ctx.lineTo(x - 14, y - 6);
  ctx.stroke();
  // Flickering flame: three layered tongues, pure functions of time.
  const flick = (k) => 1 + 0.18 * Math.sin(t * 13 + k * 2.1) + 0.08 * Math.sin(t * 29 + k);
  const tongue = (w, h, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w, y + 6);
    ctx.quadraticCurveTo(x - w * 0.7, y - h * 0.5, x + Math.sin(t * 7) * 3, y - h);
    ctx.quadraticCurveTo(x + w * 0.7, y - h * 0.5, x + w, y + 6);
    ctx.closePath();
    ctx.fill();
  };
  tongue(13 * flick(0), 34 * flick(0), P.flameC);
  tongue(10 * flick(1), 27 * flick(1), P.flameB);
  tongue(6 * flick(2), 19 * flick(2), P.flameA);
  // Rising embers, pure functions of time and index.
  for (let i = 0; i < 14; i++) {
    const cyc = ((t * 26 + i * 53) % 110) / 110;
    const ex = x + Math.sin(t * 2 + i * 1.7) * 20 * (1 - cyc);
    const ey = y - 8 - cyc * 110;
    ctx.fillStyle = P.ember;
    ctx.globalAlpha = 0.9 * (1 - cyc);
    ctx.beginPath();
    ctx.arc(ex, ey, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, s) {
  const p = s.player;
  const t = s.time;
  const bob = Math.sin(t * 9) * 1.5;
  // Blink while briefly invulnerable after a bite.
  if (p.invuln > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Hooded cloak.
  ctx.fillStyle = P.forager;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 26 + bob);
  ctx.quadraticCurveTo(p.x - 15, p.y - 6, p.x - 13, p.y + 14);
  ctx.lineTo(p.x + 13, p.y + 14);
  ctx.quadraticCurveTo(p.x + 15, p.y - 6, p.x, p.y - 26 + bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = P.foragerDark;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 22 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.skin;
  ctx.beginPath();
  ctx.arc(p.x + p.face * 3, p.y - 21 + bob, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Orange scarf, fluttering.
  ctx.strokeStyle = P.scarf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x - 8, p.y - 12 + bob);
  ctx.quadraticCurveTo(
    p.x - 16 - p.face * 4,
    p.y - 8 + Math.sin(t * 6) * 2,
    p.x - 20 - p.face * 6,
    p.y - 4 + Math.sin(t * 6 + 1) * 3,
  );
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Click-to-walk marker.
  if (p.tx !== null) {
    ctx.strokeStyle = 'rgba(242,232,213,0.7)';
    ctx.lineWidth = 2;
    const r = 8 + Math.sin(t * 6) * 2;
    ctx.beginPath();
    ctx.arc(p.tx, p.ty, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWolf(ctx, s, w) {
  const t = s.time;
  const a = Math.atan2(s.player.y - w.y, s.player.x - w.x);
  // Body, pointing at the forager.
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(a);
  ctx.fillStyle = P.wolf;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Pale rim.
  ctx.strokeStyle = P.wolfRim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Head and ears.
  ctx.fillStyle = P.wolf;
  ctx.beginPath();
  ctx.arc(20, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -7);
  ctx.lineTo(19, -14);
  ctx.lineTo(23, -6);
  ctx.moveTo(16, 7);
  ctx.lineTo(19, 14);
  ctx.lineTo(23, 6);
  ctx.fill();
  // Tail, wagging with the run.
  ctx.strokeStyle = P.wolf;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.quadraticCurveTo(-26, Math.sin(t * 10 + w.x) * 5, -30, Math.sin(t * 10 + w.x) * 7);
  ctx.stroke();
  ctx.restore();
  // Glowing amber eyes.
  const ex = w.x + Math.cos(a) * 24;
  const ey = w.y + Math.sin(a) * 24;
  const px = -Math.sin(a);
  const py = Math.cos(a);
  ctx.fillStyle = P.wolfEye;
  ctx.beginPath();
  ctx.arc(ex + px * 3.5, ey + py * 3.5, 2.2, 0, Math.PI * 2);
  ctx.arc(ex - px * 3.5, ey - py * 3.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawFireflies(ctx, s) {
  if (s.darkness < 0.5) return;
  const t = s.time;
  for (let i = 0; i < 24; i++) {
    const d = s.decor[i * 7 % s.decor.length];
    const x = d.x + Math.sin(t * 0.7 + i * 2.3) * 26;
    const y = d.y + Math.cos(t * 0.5 + i * 1.9) * 18;
    const a = (0.35 + 0.4 * Math.sin(t * 3 + i * 1.3)) * s.darkness;
    if (a <= 0) continue;
    ctx.fillStyle = P.firefly;
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNight(ctx, s) {
  if (s.darkness <= 0) return;
  // The day/night overlay.
  ctx.fillStyle = `rgba(${P.night},${(s.darkness * 0.5).toFixed(3)})`;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  // Firelight punches back through the dark.
  if (s.fire.built) {
    const g = ctx.createRadialGradient(
      CFG.CAMP.x, CFG.CAMP.y, 10,
      CFG.CAMP.x, CFG.CAMP.y, CFG.FIRE_LIGHT_R + 40,
    );
    g.addColorStop(0, `rgba(${P.fireGlow},${(0.5 * s.darkness).toFixed(3)})`);
    g.addColorStop(1, `rgba(${P.fireGlow},0)`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(CFG.CAMP.x, CFG.CAMP.y, CFG.FIRE_LIGHT_R + 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  // Moon glow at full night.
  if (s.darkness > 0.8) {
    ctx.fillStyle = `rgba(240,238,220,${(0.12 * s.darkness).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(1120, 90, 60, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(16,20,16,0.72)';
  rr(ctx, x - 6, y - 6, w + 12, h + 24, 8);
  ctx.fill();
  ctx.fillStyle = P.hudText;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x, y - 8 + 12);
  ctx.fillStyle = P.barBg;
  rr(ctx, x, y + 8, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    rr(ctx, x, y + 8, Math.max(8, w * frac), h, 5);
    ctx.fill();
  }
  ctx.fillStyle = P.hudText;
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 8 + 12);
}

function drawHUD(ctx, s) {
  const p = s.player;
  // Health and hunger, top-left.
  bar(ctx, 20, 16, 180, 13, p.hp / CFG.HP_MAX, P.hpBar, 'HEALTH', `${Math.ceil(p.hp)}`);
  bar(ctx, 20, 58, 180, 13, p.hunger / CFG.HUNGER_MAX, P.hungerBar, 'HUNGER', `${Math.ceil(p.hunger)}`);
  // Day dial, top-centre.
  const cx = CFG.W / 2;
  ctx.fillStyle = P.hudBg;
  ctx.beginPath();
  ctx.arc(cx, 34, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = P.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 34, 30, -Math.PI / 2, -Math.PI / 2 + (s.phaseT / (s.phase === 'day' ? CFG.DAY_LEN : CFG.NIGHT_LEN)) * Math.PI * 2);
  ctx.stroke();
  if (s.phase === 'day') {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(cx, 34, 13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#e8e6da';
    ctx.beginPath();
    ctx.arc(cx, 34, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.hudBg;
    ctx.beginPath();
    ctx.arc(cx + 5, 31, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = P.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${s.day}`, cx, 82);
  // Score and days, top-right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`SCORE ${liveScore(s)}`, CFG.W - 20, 34);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = P.hudMuted;
  ctx.fillText(`${s.days} day${s.days === 1 ? '' : 's'} survived`, CFG.W - 20, 56);
  // Inventory chips, bottom-left.
  const chips = [
    ['WOOD', s.inv.wood, '#b08954'],
    ['STONE', s.inv.stone, '#9aa0a6'],
    ['BERRY', s.inv.berry, '#e04536'],
    ['ROAST', s.inv.roast, '#e8a33d'],
  ];
  let x = 20;
  ctx.font = 'bold 13px system-ui, sans-serif';
  for (const [label, n, color] of chips) {
    const w = 30 + label.length * 8 + 22;
    ctx.fillStyle = P.chipBg;
    rr(ctx, x, CFG.H - 52, w, 32, 8);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 16, CFG.H - 36, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.hudText;
    ctx.textAlign = 'left';
    ctx.fillText(`${label} ${n}`, x + 28, CFG.H - 32);
    x += w + 8;
  }
  // Buttons, bottom-right.
  for (const [name, b] of Object.entries(CFG.BUTTONS)) {
    const ok = actionAvailable(s, name);
    ctx.fillStyle = ok ? P.btnBg : P.btnOff;
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = ok ? P.accent : 'rgba(154,154,146,0.5)';
    ctx.lineWidth = 1.5;
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    ctx.fillStyle = ok ? P.btnText : P.btnOffText;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.label} (${b.key})`, b.x + b.w / 2, b.y + 27);
  }
  // Context hint, bottom-centre.
  ctx.fillStyle = P.hudText;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(hintFor(s), CFG.W / 2, CFG.H - 22);
}

function panel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(10,12,10,0.66)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  const w = 620;
  const h = 120 + lines.length * 26;
  const x = (CFG.W - w) / 2;
  const y = (CFG.H - h) / 2;
  ctx.fillStyle = 'rgba(22,28,20,0.94)';
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, CFG.W / 2, y + 62);
  ctx.fillStyle = P.hudText;
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, CFG.W / 2, y + 100 + i * 26);
  });
}

export function draw(ctx, s, ui) {
  drawGround(ctx, s);
  drawNodes(ctx, s);
  drawFire(ctx, s);
  drawPlayer(ctx, s);
  for (const w of s.wolves) drawWolf(ctx, s, w);
  drawFireflies(ctx, s);
  drawNight(ctx, s);
  if (ui.screen === 'play' || ui.screen === 'paused') drawHUD(ctx, s);
  if (ui.screen === 'title') {
    panel(
      ctx,
      'EMBER HOLLOW',
      [
        'You are Ash, a lone forager in a pine hollow.',
        'Gather by day — hold E near pines, rocks and berry bushes.',
        'Press B at camp to build a fire (5 wood + 3 stone). Wolves fear its light.',
        'Press C by the fire to roast berries, Q to eat. Survive 5 days.',
        'Move: WASD / arrows, or click the ground.  P pauses.',
        '',
        'Press Space to start',
      ],
      P.accent,
    );
  } else if (ui.screen === 'paused') {
    panel(ctx, 'PAUSED', ['The hollow waits.', 'Press P or Esc to carry on.'], P.hudMuted);
  } else if (ui.screen === 'win') {
    panel(
      ctx,
      'THE HOLLOW IS YOURS',
      [
        `Five dawns survived — score ${liveScore(s)}.`,
        'The fire never went out, and neither did you.',
        '',
        'Press Space to keep playing',
      ],
      P.accent,
    );
  } else if (ui.screen === 'lose') {
    panel(
      ctx,
      'THE HOLLOW TOOK YOU',
      [
        `You survived ${s.days} day${s.days === 1 ? '' : 's'} — score ${liveScore(s)}.`,
        `Best this session: ${ui.best}.`,
        '',
        'Press Space to try again',
      ],
      P.hpBar,
    );
  }
}
