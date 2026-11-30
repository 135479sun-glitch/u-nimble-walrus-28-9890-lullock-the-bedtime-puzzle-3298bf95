// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The session moves through four screens: title, play,
// the breathing cue, and goodnight.
//
// ?seed=N fixes the night's starting offsets. ?shot=start|mid|dim|breath (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot. ?selftest=1 runs the whole session
// scripted — rings turned home, breath finished — and reports window.__selftest.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { beginAgain, beginSession, createWorld, updateWorld } from './world.js';
import { createAudio, playEvents, setDuskLevel, setEnabled, startAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const hint = document.getElementById('hint');
const titleEl = document.getElementById('title');
const goodnightEl = document.getElementById('goodnight');
const beginBtn = document.getElementById('beginBtn');
const againBtn = document.getElementById('againBtn');
const soundBtn = document.getElementById('soundBtn');

const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, world, {
  onBegin: () => begin(),
  onAgain: () => again(),
  onToggleSound: () => toggleSound(),
});

let soundOn = true;
let lastHint = '';

function syncDom() {
  titleEl.classList.toggle('hidden', world.phase !== 'title');
  goodnightEl.classList.toggle('hidden', world.phase !== 'goodnight');
  if (world.hint !== lastHint) {
    hint.textContent = world.hint;
    status.textContent = world.hint;
    lastHint = world.hint;
  }
}

function begin() {
  startAudio(audio);
  beginSession(world);
  syncDom();
}

function again() {
  beginAgain(world, createRandom(Math.floor(Math.random() * 4294967296)));
  syncDom();
}

function toggleSound() {
  soundOn = !soundOn;
  setEnabled(audio, soundOn);
  soundBtn.textContent = soundOn ? 'sound: on' : 'sound: off';
}

beginBtn.addEventListener('click', begin);
againBtn.addEventListener('click', again);
soundBtn.addEventListener('click', toggleSound);

if (shot) {
  stageShot(world, renderer, shot);
  syncDom();
  if (shot === 'breath') hint.textContent = 'breathe with the light';
} else if (selftest) {
  // Scripted run-through: begin, turn every ring home, let the breath finish.
  runSelfTest();
} else {
  let last = performance.now();
  let acc = 0;
  function tick(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += elapsed;
    while (acc >= STEP) {
      input.pollKeys(STEP);
      updateWorld(world, STEP);
      acc -= STEP;
    }
    playEvents(audio, world.events, world.dusk);
    setDuskLevel(audio, world.dusk);
    renderer.frame(world);
    syncDom();
    requestAnimationFrame(tick);
  }
  renderer.frame(world);
  syncDom();
  requestAnimationFrame(tick);
}

/** Drive the whole session without a pointer: turn each ring home, wait for the
 *  breath to finish, and leave a small report on window.__selftest. */
function runSelfTest() {
  const report = { phases: [], errors: [], done: false };
  window.addEventListener('error', (e) => report.errors.push(String(e.message)));
  begin();
  const log = [];
  let guard = 0;
  const step = () => {
    guard += 1;
    if (guard > 60 * 120) {
      report.done = false;
      report.errors.push('selftest timed out');
      window.__selftest = report;
      return;
    }
    input.pollKeys(STEP);
    // Turn every unsettled ring straight toward home.
    for (const ring of world.rings) {
      if (!ring.settled) ring.target = ring.home;
    }
    updateWorld(world, STEP);
    if (world.phase !== log[log.length - 1]) {
      log.push(world.phase);
      report.phases = [...log];
    }
    playEvents(audio, world.events, world.dusk);
    setDuskLevel(audio, world.dusk);
    renderer.frame(world);
    syncDom();
    if (world.phase === 'goodnight') {
      report.done = true;
      report.dusk = world.dusk;
      report.settled = world.rings.filter((r) => r.settled).length;
      report.breaths = world.breath.count;
      window.__selftest = report;
      return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
