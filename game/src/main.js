// Ember Hollow — boot, the fixed-step loop, the screens and tiny sounds.
// ?shot=day|night|end&seed=7 stages a screenshot scene: the autopilot plays the
// real rules forward and the frame freezes when the scene is ready.

import { CFG } from './config.js';
import { EV, createWorld, liveScore, stepWorld } from './world.js';
import { draw } from './render.js';
import { createInput } from './input.js';
import { autopilot, shotReady } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotKind = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647) + 1;

let world = createWorld(seed);
let screen = shotKind ? 'play' : 'title'; // a shot scene starts playing at once
let shotDone = false;
let best = 0;
let acc = 0;
let last = performance.now();

const input = createInput(canvas);

// --- tiny synthesized sounds (oscillator bleeps, no audio files) --------------
let audio = null;
function beep(freq, dur, type = 'sine', vol = 0.07) {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') void audio.resume();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + dur);
  } catch {
    // Sound is garnish; a game with no audio still plays.
  }
}

function soundFor(ev) {
  if (ev & EV.BITTEN) beep(150, 0.16, 'sawtooth', 0.09);
  if (ev & EV.GATHERED) beep(880, 0.06);
  if (ev & EV.BUILT) {
    beep(330, 0.09, 'triangle');
    setTimeout(() => beep(495, 0.1, 'triangle'), 90);
  }
  if (ev & EV.ATE) beep(520, 0.08);
  if (ev & EV.COOKED) beep(660, 0.1, 'triangle');
  if (ev & EV.DAWN) beep(740, 0.12, 'sine', 0.05);
}

function freshWorld() {
  return createWorld((Date.now() % 2147483647) + 1);
}

function stepOnce() {
  let ctrl;
  if (shotKind) {
    ctrl = autopilot(shotKind, world);
  } else {
    const snap = input.poll();
    const actions = new Set(snap.actions);
    ctrl = {
      mx: snap.mx,
      my: snap.my,
      gather: snap.gather,
      build: actions.has('build'),
      eat: actions.has('eat'),
      cook: actions.has('cook'),
      tx: snap.tx,
      ty: snap.ty,
    };
    // Screen-level actions from the same queue.
    if (actions.has('start')) {
      if (screen === 'title') screen = 'play';
      else if (screen === 'win') {
        world.over = null; // keep playing endlessly after the victory
        screen = 'play';
      } else if (screen === 'lose') {
        world = freshWorld();
        screen = 'play';
      } else if (screen === 'paused') screen = 'play';
    }
    if (actions.has('pause') && (screen === 'play' || screen === 'paused')) {
      screen = screen === 'play' ? 'paused' : 'play';
    }
  }
  const ev = stepWorld(world, CFG.STEP, ctrl);
  if (ev) soundFor(ev);
  if (ev & EV.WIN) screen = 'win';
  if (ev & EV.LOSE) {
    best = Math.max(best, liveScore(world));
    screen = 'lose';
  }
  // A finished walk clears the input's target so it is not re-sent.
  if (world.player.tx === null) input.clearTarget();
  // Screenshot scenes freeze the moment they are ready.
  if (shotKind && !shotDone && shotReady(shotKind, world)) {
    shotDone = true;
    window.__shotReady = true;
    document.title = 'SHOT READY';
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  if (screen === 'play' && !shotDone) {
    acc += dt;
    let n = 0;
    while (acc >= CFG.STEP && n < 5) {
      stepOnce();
      acc -= CFG.STEP;
      n++;
      if (shotDone) {
        acc = 0;
        break;
      }
    }
    if (n === 5) acc = 0;
  }
  draw(ctx, world, { screen, best });
}

// Leaving the tab pauses a running game.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play' && !shotKind) screen = 'paused';
});

requestAnimationFrame(frame);
