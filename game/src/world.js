// Ember Hollow — the rules and the state. No drawing, no browser: step(dt, ctrl)
// advances one fixed step and returns event bit flags, so the same code drives
// the game, the screenshot scenes and the headless win probe.

import { CFG } from './config.js';
import { makeRng } from './random.js';

// Event bit flags returned by stepWorld.
export const EV = {
  GATHERED: 1,
  BUILT: 2,
  ATE: 4,
  COOKED: 8,
  BITTEN: 16,
  DUSK: 32,
  DAWN: 64,
  WIN: 128,
  LOSE: 256,
};

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// How many wolves dusk brings on a given day.
export function wolfCountForDay(day) {
  return Math.min(2 + (day - 1), 6);
}

// The score, tallied live from the state — never only at dawn.
export function liveScore(s) {
  return s.days * CFG.SCORE_DAY + s.gathered * CFG.SCORE_GATHER + s.cooked * CFG.SCORE_COOK;
}

// Scatter the resource nodes: seeded, clear of the camp, kept apart.
function scatterNodes(rng) {
  const nodes = [];
  for (const [kind, spec] of Object.entries(CFG.NODES)) {
    for (let i = 0; i < spec.count; i++) {
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 200 && !ok; tries++) {
        x = rng.range(40, CFG.W - 40);
        y = rng.range(40, CFG.H - 40);
        ok = dist(x, y, CFG.CAMP.x, CFG.CAMP.y) >= CFG.NODE_MIN_CAMP_DIST;
        if (ok) {
          for (const n of nodes) {
            if (dist(x, y, n.x, n.y) < CFG.NODE_MIN_NODE_DIST) {
              ok = false;
              break;
            }
          }
        }
      }
      nodes.push({ kind, x, y, max: spec.charges, left: spec.charges });
    }
  }
  return nodes;
}

// A few hundred grass tufts and pebbles, placed once per seed.
function scatterDecor(rng) {
  const decor = [];
  for (let i = 0; i < 260; i++) {
    decor.push({
      x: rng.range(0, CFG.W),
      y: rng.range(0, CFG.H),
      s: rng.range(2, 5),
      pebble: rng.next() < 0.18,
    });
  }
  return decor;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    day: 1,
    phase: 'day', // 'day' | 'night'
    phaseT: 0, // seconds into the current phase
    time: 0, // seconds since the game started
    darkness: 0, // 0 = full day, 1 = full night; eases toward its target
    player: {
      x: CFG.CAMP.x,
      y: CFG.CAMP.y + 60,
      tx: null, // click-to-walk target, or null
      ty: null,
      hp: CFG.HP_MAX,
      hunger: CFG.HUNGER_MAX,
      invuln: 0,
      sinceHurt: 99,
      face: 1, // -1 left, 1 right
    },
    nodes: scatterNodes(rng),
    decor: scatterDecor(rng),
    fire: { built: false },
    inv: { wood: 0, stone: 0, berry: 0, roast: 0 },
    gathered: 0,
    cooked: 0,
    days: 0, // days survived, banked at each dawn
    wolves: [],
    gather: null, // { node, t } while a gather is in progress
    over: null, // null | 'win' | 'lose'
    won: false, // the victory banner has been shown once
    rng, // kept for wolf spawns; deterministic per seed
  };
}

function nearestNodeInRange(s, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const n of s.nodes) {
    if (n.left <= 0) continue;
    const d = dist(x, y, n.x, n.y);
    if (d <= CFG.GATHER_DIST && d < bestD) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

function spawnWolves(s) {
  const n = wolfCountForDay(s.day);
  for (let i = 0; i < n; i++) {
    const edge = s.rng.int(0, 3);
    let x;
    let y;
    const m = CFG.WOLF_EDGE;
    if (edge === 0) {
      x = s.rng.range(m, CFG.W - m);
      y = m;
    } else if (edge === 1) {
      x = s.rng.range(m, CFG.W - m);
      y = CFG.H - m;
    } else if (edge === 2) {
      x = m;
      y = s.rng.range(m, CFG.H - m);
    } else {
      x = CFG.W - m;
      y = s.rng.range(m, CFG.H - m);
    }
    s.wolves.push({ x, y, cd: 0, flee: false });
  }
}

function wolfSpeed(s) {
  return Math.min(
    CFG.WOLF_SPEED + CFG.WOLF_SPEED_PER_DAY * (s.day - 1),
    CFG.WOLF_SPEED_MAX,
  );
}

// One fixed step. ctrl: { mx, my } move vector (or null), gather held,
// build/eat/cook one-shot presses, tx/ty click target (or null).
// Returns event bit flags.
export function stepWorld(s, dt, ctrl) {
  if (s.over) return 0;
  let ev = 0;
  const p = s.player;
  s.time += dt;
  s.phaseT += dt;

  // --- movement -------------------------------------------------------------
  let vx = 0;
  let vy = 0;
  if (ctrl.mx !== 0 || ctrl.my !== 0) {
    vx = ctrl.mx;
    vy = ctrl.my;
    p.tx = null;
    p.ty = null;
  } else if (ctrl.tx !== null && ctrl.tx !== undefined) {
    p.tx = ctrl.tx;
    p.ty = ctrl.ty;
  }
  if (p.tx !== null) {
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 5) {
      p.tx = null;
      p.ty = null;
    } else {
      vx = dx / d;
      vy = dy / d;
    }
  }
  const len = Math.hypot(vx, vy);
  if (len > 0) {
    p.x += (vx / len) * CFG.PLAYER_SPEED * dt;
    p.y += (vy / len) * CFG.PLAYER_SPEED * dt;
    if (vx !== 0) p.face = vx > 0 ? 1 : -1;
  }
  p.x = Math.max(20, Math.min(CFG.W - 20, p.x));
  p.y = Math.max(20, Math.min(CFG.H - 20, p.y));

  // --- gathering ------------------------------------------------------------
  if (ctrl.gather) {
    const node = nearestNodeInRange(s, p.x, p.y);
    if (node) {
      if (!s.gather || s.gather.node !== node) s.gather = { node, t: 0 };
      s.gather.t += dt;
      if (s.gather.t >= CFG.GATHER_TIME) {
        node.left -= 1;
        const yieldKind = CFG.NODES[node.kind].yield;
        s.inv[yieldKind] += 1;
        s.gathered += 1;
        s.gather = null;
        ev |= EV.GATHERED;
      }
    } else {
      s.gather = null;
    }
  } else {
    s.gather = null;
  }

  // --- build / eat / cook (one-shot) -----------------------------------------
  const dCamp = dist(p.x, p.y, CFG.CAMP.x, CFG.CAMP.y);
  if (ctrl.build && !s.fire.built && dCamp <= CFG.BUILD_DIST) {
    if (s.inv.wood >= CFG.FIRE_COST_WOOD && s.inv.stone >= CFG.FIRE_COST_STONE) {
      s.inv.wood -= CFG.FIRE_COST_WOOD;
      s.inv.stone -= CFG.FIRE_COST_STONE;
      s.fire.built = true;
      ev |= EV.BUILT;
    }
  }
  if (ctrl.eat && p.hunger < CFG.HUNGER_MAX) {
    if (s.inv.roast > 0) {
      s.inv.roast -= 1;
      p.hunger = Math.min(CFG.HUNGER_MAX, p.hunger + CFG.EAT_ROAST);
      ev |= EV.ATE;
    } else if (s.inv.berry > 0) {
      s.inv.berry -= 1;
      p.hunger = Math.min(CFG.HUNGER_MAX, p.hunger + CFG.EAT_BERRY);
      ev |= EV.ATE;
    }
  }
  if (ctrl.cook && s.fire.built && dCamp <= CFG.FIRE_LIGHT_R && s.inv.berry > 0) {
    s.inv.berry -= 1;
    s.inv.roast += 1;
    s.cooked += 1;
    ev |= EV.COOKED;
  }

  // --- hunger, starvation, regen ---------------------------------------------
  p.hunger = Math.max(0, p.hunger - CFG.HUNGER_DRAIN * dt);
  if (p.hunger <= 0) p.hp -= CFG.HP_STARVE * dt;
  p.invuln = Math.max(0, p.invuln - dt);
  p.sinceHurt += dt;
  if (p.hunger > CFG.REGEN_HUNGER_MIN && p.sinceHurt > CFG.REGEN_SAFE_S && p.hp > 0) {
    p.hp = Math.min(CFG.HP_MAX, p.hp + CFG.HP_REGEN * dt);
  }

  // --- wolves -----------------------------------------------------------------
  const speed = wolfSpeed(s);
  for (let wi = 0; wi < s.wolves.length; wi++) {
    const w = s.wolves[wi];
    w.cd = Math.max(0, w.cd - dt);
    if (w.flee) {
      const dx = w.x - CFG.CAMP.x;
      const dy = w.y - CFG.CAMP.y;
      const d = Math.hypot(dx, dy) || 1;
      w.x += (dx / d) * 220 * dt;
      w.y += (dy / d) * 220 * dt;
      continue;
    }
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    let mx = dx / d;
    let my = dy / d;
    if (s.fire.built) {
      const dc = dist(w.x, w.y, CFG.CAMP.x, CFG.CAMP.y);
      if (dc <= CFG.FIRE_LIGHT_R + 6) {
        // Will not enter the firelight: slide around its edge toward the
        // forager's side of the circle and wait there. Each wolf holds its
        // own station around the circle (spread by index), so a pack reads
        // as wolves circling the fire instead of one pile.
        const a = Math.atan2(w.y - CFG.CAMP.y, w.x - CFG.CAMP.x);
        const ap = Math.atan2(p.y - CFG.CAMP.y, p.x - CFG.CAMP.x);
        const spread = (wi - (s.wolves.length - 1) / 2) * 0.55;
        let diff = ap + spread - a;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const dir = diff >= 0 ? 1 : -1;
        mx = -Math.sin(a) * dir;
        my = Math.cos(a) * dir;
      }
    }
    w.x += mx * speed * dt;
    w.y += my * speed * dt;
    // Never drift inside the light: push back out to its edge.
    if (s.fire.built) {
      const dc = dist(w.x, w.y, CFG.CAMP.x, CFG.CAMP.y);
      if (dc < CFG.FIRE_LIGHT_R + 4) {
        const a = Math.atan2(w.y - CFG.CAMP.y, w.x - CFG.CAMP.x);
        w.x = CFG.CAMP.x + Math.cos(a) * (CFG.FIRE_LIGHT_R + 4);
        w.y = CFG.CAMP.y + Math.sin(a) * (CFG.FIRE_LIGHT_R + 4);
      }
    }
    w.x = Math.max(8, Math.min(CFG.W - 8, w.x));
    w.y = Math.max(8, Math.min(CFG.H - 8, w.y));
    // Bite.
    if (dist(w.x, w.y, p.x, p.y) < CFG.PLAYER_R + CFG.WOLF_R && w.cd <= 0 && p.invuln <= 0) {
      p.hp -= CFG.BITE_DMG;
      w.cd = CFG.BITE_CD;
      p.invuln = CFG.INVULN;
      p.sinceHurt = 0;
      ev |= EV.BITTEN;
    }
  }
  // Fled wolves leave the field.
  s.wolves = s.wolves.filter(
    (w) => w.x > -60 && w.x < CFG.W + 60 && w.y > -60 && w.y < CFG.H + 60,
  );

  // --- day / night transitions -----------------------------------------------
  // The transition is decided from the phase length and the phase clock in one
  // place, so dusk fires exactly once, on the first night, and every night.
  if (s.phase === 'day' && s.phaseT >= CFG.DAY_LEN) {
    s.phase = 'night';
    s.phaseT = 0;
    spawnWolves(s);
    ev |= EV.DUSK;
  } else if (s.phase === 'night' && s.phaseT >= CFG.NIGHT_LEN) {
    s.phase = 'day';
    s.phaseT = 0;
    for (const w of s.wolves) w.flee = true;
    for (const n of s.nodes) n.left = Math.min(n.max, n.left + 1);
    s.days += 1;
    s.day += 1;
    ev |= EV.DAWN;
    if (s.day === CFG.WIN_DAY) {
      // Greet the dawn of Day 6 exactly once: later dawns keep counting
      // without re-triggering, so Space can keep the game going endlessly.
      s.over = 'win';
      s.won = true;
      ev |= EV.WIN;
    }
  }

  // Darkness eases toward its target over the ramp time.
  const target = s.phase === 'night' ? 1 : 0;
  const step = dt / CFG.DARK_RAMP;
  if (s.darkness < target) s.darkness = Math.min(target, s.darkness + step);
  else if (s.darkness > target) s.darkness = Math.max(target, s.darkness - step);

  // --- death ------------------------------------------------------------------
  if (p.hp <= 0) {
    p.hp = 0;
    s.over = 'lose';
    ev |= EV.LOSE;
  }
  return ev;
}

// Whether a HUD action is available right now (for the greyed-out buttons).
export function actionAvailable(s, action) {
  const p = s.player;
  const dCamp = dist(p.x, p.y, CFG.CAMP.x, CFG.CAMP.y);
  if (action === 'eat') {
    return p.hunger < CFG.HUNGER_MAX && (s.inv.roast > 0 || s.inv.berry > 0);
  }
  if (action === 'cook') {
    return s.fire.built && dCamp <= CFG.FIRE_LIGHT_R && s.inv.berry > 0;
  }
  if (action === 'build') {
    return (
      !s.fire.built &&
      dCamp <= CFG.BUILD_DIST &&
      s.inv.wood >= CFG.FIRE_COST_WOOD &&
      s.inv.stone >= CFG.FIRE_COST_STONE
    );
  }
  return false;
}

// A one-line context hint for the bottom of the screen.
export function hintFor(s) {
  const p = s.player;
  if (s.over === 'win') return 'The Hollow is yours — press Space to keep playing.';
  if (s.over === 'lose') return 'Press Space to try again.';
  if (s.phase === 'night' && !s.fire.built) {
    return 'Night is here and the wolves are out — run, and build a fire at dawn.';
  }
  if (s.phase === 'night' && s.fire.built) {
    return 'Stay in the firelight — the wolves will not enter it.';
  }
  if (!s.fire.built) {
    if (s.inv.wood < CFG.FIRE_COST_WOOD) return 'Hold E near a pine to gather wood for the fire.';
    if (s.inv.stone < CFG.FIRE_COST_STONE) return 'Hold E near a rock to gather stone for the fire.';
    const dCamp = dist(p.x, p.y, CFG.CAMP.x, CFG.CAMP.y);
    if (dCamp > CFG.BUILD_DIST) return 'Carry the wood and stone back to camp, then press B.';
    return 'Press B to build the campfire.';
  }
  if (p.hunger < 45 && (s.inv.roast > 0 || s.inv.berry > 0)) {
    return 'Hungry — press Q to eat. Roast fills more than a raw berry.';
  }
  if (s.inv.berry > 0 && s.inv.roast < 2) return 'Press C by the fire to roast a berry (+40 hunger).';
  return 'Gather by day — berries, wood and stone. The fire keeps the night back.';
}
