// Ember Hollow — screenshot scenes. A simple autopilot plays the real rules
// forward from a fresh seeded world, and each scene freezes at a deterministic
// moment so the same seed always gives the same frame. The autopilot is pure
// (world state in, controls out), so the headless win probe runs it in Node.

import { CFG } from './config.js';

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const EMPTY = { mx: 0, my: 0, gather: false, build: false, eat: false, cook: false, tx: null, ty: null };

function nearestNode(s, kinds) {
  const p = s.player;
  let best = null;
  let bestD = Infinity;
  for (const n of s.nodes) {
    if (n.left <= 0) continue;
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = dist(p.x, p.y, n.x, n.y);
    if (d < bestD) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

function nearestWolf(s) {
  const p = s.player;
  let best = null;
  let bestD = Infinity;
  for (const w of s.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < bestD) {
      best = w;
      bestD = d;
    }
  }
  return best ? { wolf: best, d: bestD } : null;
}

// Walk toward (x, y); gather when close enough to the node.
function goTo(s, x, y, node) {
  const p = s.player;
  const d = dist(p.x, p.y, x, y);
  if (node && d <= CFG.GATHER_DIST) return { ...EMPTY, gather: true };
  if (d < 4) return { ...EMPTY };
  return { ...EMPTY, mx: (x - p.x) / d, my: (y - p.y) / d };
}

// The competent forager: fire before dark, berries for the pot, the firelight
// at night. Wins five days when the loop holds.
function competent(s) {
  const p = s.player;
  const dCamp = dist(p.x, p.y, CFG.CAMP.x, CFG.CAMP.y);
  const inLight = s.fire.built && dCamp <= CFG.FIRE_LIGHT_R;
  // Deep inside the light: a wolf circling the fire's edge (radius ~179) can
  // still reach a forager who only just steps inside it (radius 175), so the
  // safe place at night is by the fire itself, not the edge of the light.
  const safe = dCamp <= 100;
  const atFire = dCamp <= 40;

  // A wolf too close and no safe light: run for the fire, or away.
  const threat = nearestWolf(s);
  if (threat && threat.d < 110 && !safe) {
    if (s.fire.built) return goTo(s, CFG.CAMP.x, CFG.CAMP.y, null);
    const w = threat.wolf;
    const d = threat.d || 1;
    return { ...EMPTY, mx: (p.x - w.x) / d, my: (p.y - w.y) / d };
  }

  // Night, fire lit: stand by the fire, cook and eat.
  if (s.phase === 'night' && s.fire.built) {
    if (!atFire) return goTo(s, CFG.CAMP.x, CFG.CAMP.y, null);
    if (s.inv.berry > 0 && s.inv.roast < 3) return { ...EMPTY, cook: true };
    if (p.hunger < 55 && (s.inv.roast > 0 || s.inv.berry > 0)) return { ...EMPTY, eat: true };
    return { ...EMPTY };
  }

  // Head home before dark, and wait out the last of the day by the fire.
  if (s.phase === 'day' && s.phaseT > 24 && s.fire.built) {
    if (!atFire) return goTo(s, CFG.CAMP.x, CFG.CAMP.y, null);
    if (s.inv.berry > 0 && s.inv.roast < 3) return { ...EMPTY, cook: true };
    if (p.hunger < 55 && (s.inv.roast > 0 || s.inv.berry > 0)) return { ...EMPTY, eat: true };
    return { ...EMPTY };
  }

  // No fire yet: wood, then stone, then build at camp.
  if (!s.fire.built) {
    if (s.inv.wood < CFG.FIRE_COST_WOOD) {
      const n = nearestNode(s, ['tree']);
      if (n) return goTo(s, n.x, n.y, n);
    }
    if (s.inv.stone < CFG.FIRE_COST_STONE) {
      const n = nearestNode(s, ['rock']);
      if (n) return goTo(s, n.x, n.y, n);
    }
    if (dCamp > CFG.BUILD_DIST - 10) return goTo(s, CFG.CAMP.x, CFG.CAMP.y, null);
    return { ...EMPTY, build: true };
  }

  // Fire lit, day: roast what was gathered, then gather more berries.
  if (s.inv.roast < 2 && s.inv.berry > 0) {
    if (!inLight) return goTo(s, CFG.CAMP.x, CFG.CAMP.y, null);
    return { ...EMPTY, cook: true };
  }
  if (s.inv.berry < 4) {
    const n = nearestNode(s, ['bush']);
    if (n) return goTo(s, n.x, n.y, n);
  }
  if (p.hunger < 55 && (s.inv.roast > 0 || s.inv.berry > 0)) return { ...EMPTY, eat: true };
  // Keep gathering for the score: whatever still has charges.
  const n = nearestNode(s, null);
  if (n) return goTo(s, n.x, n.y, n);
  return { ...EMPTY };
}

// The hurried forager: berries only, never builds, keeps gathering after dark
// and is caught on the first night.
function hurried(s) {
  const p = s.player;
  if (p.hunger < 55 && (s.inv.roast > 0 || s.inv.berry > 0)) return { ...EMPTY, eat: true };
  const n = nearestNode(s, ['bush']);
  if (n) return goTo(s, n.x, n.y, n);
  const any = nearestNode(s, null);
  if (any) return goTo(s, any.x, any.y, any);
  return { ...EMPTY };
}

export function autopilotFor(kind) {
  return kind === 'end' ? hurried : competent;
}

export function autopilot(kind, s) {
  if (s.over) return { ...EMPTY };
  return autopilotFor(kind)(s);
}

// Has this scene reached the frame it wants?
export function shotReady(kind, s) {
  if (kind === 'day') {
    // Mid-gather on day one, pockets already filling: the progress ring shows.
    if (s.phase !== 'day' || s.gathered < 3 || !s.gather) return false;
    const frac = s.gather.t / CFG.GATHER_TIME;
    return frac >= 0.25 && frac <= 0.85;
  }
  if (kind === 'night') {
    const dCamp = dist(s.player.x, s.player.y, CFG.CAMP.x, CFG.CAMP.y);
    // Both wolves must have closed in to the fire's edge, not still be
    // crossing the field from where dusk spawned them.
    const wolvesIn = s.wolves.length >= 2 && s.wolves.every(
      (w) => dist(w.x, w.y, CFG.CAMP.x, CFG.CAMP.y) <= 260,
    );
    return (
      s.phase === 'night' &&
      s.darkness >= 0.9 && // fully night: the overlay has ramped in, fireflies out
      s.fire.built &&
      wolvesIn &&
      s.inv.roast >= 2 &&
      dCamp < CFG.FIRE_LIGHT_R
    );
  }
  if (kind === 'end') {
    return s.over === 'lose';
  }
  return false;
}

export const SHOT_KINDS = ['day', 'night', 'end'];
