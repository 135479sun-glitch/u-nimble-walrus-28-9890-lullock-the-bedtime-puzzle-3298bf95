// Lullock — turn the night to sleep.
// Every tuning number and colour in one place. The playfield is a fixed 1280x800
// logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. There is no score, no timer and no fail state anywhere.

export const FIELD = { width: 1280, height: 800 };
export const CENTER = { x: 640, y: 400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The three rings, outside in: their radius, home angle and motif. */
export const RINGS = [
  { name: 'stars', radius: 292, home: 0, settleNote: 659.25 },
  { name: 'house', radius: 216, home: 0, settleNote: 587.33 },
  { name: 'moth', radius: 142, home: 0, settleNote: 523.25 },
];

/** How close (degrees) a ring must be to home before it softly settles. */
export const SETTLE_TOLERANCE = 6;
/** The slowest a ring is ever allowed to turn: the puzzle cannot be hurried. */
export const RING_MAX_SPEED = 55; // degrees per second
export const KEY_SPEED = 34; // degrees per second while an arrow key is held
export const TITLE_DRIFT = 4; // degrees per second, the title screen's dreamy drift

/** Dusk deepens with each settled ring; the last of it arrives with the breath. */
export const DUSK = { perRing: 0.28, breath: 0.16 };

/** The closing breathing cue: inhale 4 s, exhale 6 s, three slow breaths. */
export const BREATH = { inhale: 4, exhale: 6, count: 3 };

export const PALETTE = {
  skyTop: ['#2e2a55', '#0d0c26'],
  skyBottom: ['#54406b', '#171230'],
  moon: '#f4e8c8',
  moonGlow: 'rgba(244, 232, 200, 0.35)',
  ringTrack: 'rgba(226, 214, 255, 0.16)',
  ringGold: '#e8c87a',
  notch: '#efe6ff',
  star: '#f6f1ff',
  houseWall: '#8a6a52',
  houseRoof: '#4a3550',
  windowLit: '#ffcf7d',
  pine: '#2f4a3a',
  hill: '#241d3a',
  mothWing: '#e9dcff',
  mothGlow: 'rgba(233, 220, 255, 0.5)',
  firefly: '#ffe9a8',
  text: '#f2ecff',
  muted: '#b9aecf',
  panel: 'rgba(16, 12, 34, 0.55)',
  dusk: 'rgba(6, 5, 20, 0.55)',
};

export const FONT = '"Georgia", "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
