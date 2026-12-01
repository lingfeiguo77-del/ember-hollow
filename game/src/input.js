// Ember Hollow — keyboard and pointer input. Held keys steer, one-shot presses
// queue as flags, a click on open ground walks there, a click on a HUD button
// fires it. Canvas pixels are translated to game pixels through the canvas box.

import { CFG } from './config.js';

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas, onAction) {
  const held = new Set();
  const queue = []; // one-shot actions: 'build' | 'eat' | 'cook' | 'pause' | 'start'
  let target = null; // click-to-walk target in game pixels, or null
  let gatherHeld = false;

  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * CFG.W,
      y: ((e.clientY - r.top) / r.height) * CFG.H,
    };
  }

  function buttonAt(x, y) {
    for (const [name, b] of Object.entries(CFG.BUTTONS)) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return name;
    }
    return null;
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      queue.push('start');
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      queue.push('pause');
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyE') {
      gatherHeld = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyB') {
      if (!e.repeat) queue.push('build');
      return;
    }
    if (e.code === 'KeyQ') {
      if (!e.repeat) queue.push('eat');
      return;
    }
    if (e.code === 'KeyC') {
      if (!e.repeat) queue.push('cook');
      return;
    }
    if (MOVE_KEYS[e.code]) {
      held.add(e.code);
      target = null; // keys take over from a click target
      e.preventDefault();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyE') gatherHeld = false;
    held.delete(e.code);
  });

  window.addEventListener('blur', () => {
    held.clear();
    gatherHeld = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    const g = toGame(e);
    const btn = buttonAt(g.x, g.y);
    if (btn) {
      queue.push(btn);
      if (onAction) onAction(btn);
      return;
    }
    target = g;
  });

  // One frame's control snapshot; one-shot presses are consumed.
  function poll() {
    let mx = 0;
    let my = 0;
    for (const code of held) {
      const v = MOVE_KEYS[code];
      if (v) {
        mx += v[0];
        my += v[1];
      }
    }
    const actions = queue.splice(0, queue.length);
    const t = target;
    return { mx, my, gather: gatherHeld, actions, tx: t ? t.x : null, ty: t ? t.y : null };
  }

  function clearTarget() {
    target = null;
  }

  return { poll, clearTarget };
}
