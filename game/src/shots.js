// Screenshot staging: ?shot=start|mid|dim|breath (with &seed=N) poses the app at
// one moment of its night, paints it twice and sets window.__shotReady — the same
// pattern the kit's starter uses. These are real renders of the app's own code.
import { BREATH, DUSK } from './config.js';
import { PHASE_BREATH, PHASE_GOODNIGHT, PHASE_PLAY, PHASE_TITLE, beginSession, refreshHint } from './world.js';

export function stageShot(world, renderer, name) {
  const settledCount = name === 'mid' ? 1 : name === 'dim' ? 2 : name === 'breath' ? 3 : 0;
  if (name === 'start') {
    world.phase = PHASE_TITLE;
  } else {
    world.phase = PHASE_PLAY;
    beginSession(world);
    world.rings.forEach((ring, i) => {
      if (i < settledCount) {
        ring.angle = ring.home;
        ring.target = ring.home;
        ring.settled = true;
        ring.settleGlow = 1;
      }
    });
    world.duskTarget = settledCount * DUSK.perRing;
    world.dusk = world.duskTarget;
  }
  if (name === 'breath') {
    world.phase = PHASE_BREATH;
    world.breath.index = 1;
    world.breath.t = BREATH.inhale * 0.55; // mid-inhale: the orb half open
    world.breath.phase = 'in';
    world.duskTarget = 3 * DUSK.perRing + DUSK.breath;
    world.dusk = world.duskTarget;
  }
  if (name === 'goodnight') world.phase = PHASE_GOODNIGHT;
  refreshHint(world);
  renderer.frame(world);
  renderer.frame(world);
  window.__shotReady = true;
}

export { PHASE_TITLE, PHASE_PLAY, PHASE_BREATH, PHASE_GOODNIGHT };
