// Ember Hollow — all tuning numbers, the dusk palette and the HUD button rects.
// One place for every number the rules use, so the balance can be read at a glance.

export const CFG = {
  // Field and loop
  W: 1280,
  H: 800,
  STEP: 1 / 60,
  CAMP: { x: 640, y: 400, r: 110 },
  DAY_LEN: 30, // seconds of daylight
  NIGHT_LEN: 25, // seconds of night
  DARK_RAMP: 4, // seconds the day/night overlay takes to ramp
  WIN_DAY: 6, // greet the dawn of Day 6 to win

  // Forager
  PLAYER_SPEED: 260,
  PLAYER_R: 16,

  // Gloam-wolves
  WOLF_SPEED: 150,
  WOLF_SPEED_PER_DAY: 6,
  WOLF_SPEED_MAX: 180,
  WOLF_R: 15,
  BITE_DMG: 14,
  BITE_CD: 1.2, // seconds between bites, per wolf
  INVULN: 0.8, // seconds the forager cannot be bitten again
  WOLF_EDGE: 24, // how far inside the field edge wolves spawn

  // Gathering and building
  GATHER_DIST: 56,
  GATHER_TIME: 0.7, // seconds of holding E per unit
  BUILD_DIST: 150, // press B this close to camp to build
  FIRE_COST_WOOD: 5,
  FIRE_COST_STONE: 3,
  FIRE_LIGHT_R: 175,

  // Hunger and health
  HUNGER_MAX: 100,
  HUNGER_DRAIN: 0.9, // per second
  HP_MAX: 100,
  HP_STARVE: 2.5, // health lost per second at 0 hunger
  HP_REGEN: 2, // per second, while fed and unhurt
  REGEN_HUNGER_MIN: 60,
  REGEN_SAFE_S: 3, // seconds without damage before regen starts
  EAT_ROAST: 40,
  EAT_BERRY: 22,

  // Resources: how many nodes, how many charges each
  NODES: {
    tree: { count: 8, charges: 3, yield: 'wood' },
    rock: { count: 6, charges: 2, yield: 'stone' },
    bush: { count: 7, charges: 3, yield: 'berry' },
  },
  NODE_MIN_CAMP_DIST: 150, // nodes stay clear of the camp clearing
  NODE_MIN_NODE_DIST: 70, // nodes keep apart from each other

  // Score, tallied live
  SCORE_DAY: 100,
  SCORE_GATHER: 2,
  SCORE_COOK: 5,

  // Dusk palette: one palette for the world and the HUD
  PALETTE: {
    grassA: '#33482c',
    grassB: '#263722',
    grassTuft: '#3d5a34',
    clearing: '#6d5b3d',
    clearingEdge: '#7d6a48',
    pineDark: '#1c3622',
    pineMid: '#27512e',
    pineLight: '#35683a',
    trunk: '#4a3626',
    rock: '#8d9094',
    rockDark: '#6f7276',
    bush: '#4a2e28',
    berry: '#e04536',
    forager: '#4a3b5c',
    foragerDark: '#372a46',
    scarf: '#ff8c2e',
    skin: '#e8c39a',
    wolf: '#9aa0a6',
    wolfRim: '#d8dde2',
    wolfEye: '#ffb02e',
    stoneRing: '#7a7d80',
    flameA: '#ffcf4d',
    flameB: '#ff8c2e',
    flameC: '#e04536',
    fireGlow: '255,170,60',
    ember: '#ffb347',
    firefly: '#d8f79a',
    night: '10,16,48',
    hudBg: 'rgba(16,20,16,0.72)',
    hudText: '#f2e8d5',
    hudMuted: '#c9bfa8',
    hpBar: '#d84a3a',
    hungerBar: '#e8a33d',
    barBg: '#241f1a',
    chipBg: 'rgba(20,26,18,0.78)',
    btnBg: '#3a3f35',
    btnText: '#f2e8d5',
    btnOff: '#555a52',
    btnOffText: '#9a9a92',
    accent: '#ffb02e',
  },

  // HUD buttons, bottom-right (x, y, w, h in canvas pixels)
  BUTTONS: {
    eat: { x: 1060, y: 716, w: 96, h: 44, label: 'Eat', key: 'Q' },
    cook: { x: 1164, y: 716, w: 96, h: 44, label: 'Cook', key: 'C' },
    build: { x: 1060, y: 664, w: 200, h: 44, label: 'Build fire', key: 'B' },
  },
};
