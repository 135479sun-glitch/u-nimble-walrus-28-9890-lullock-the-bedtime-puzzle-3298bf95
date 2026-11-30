// Lullock's state: one slow rotating puzzle of three rings around a crescent moon.
// Phases: title -> play -> breath -> goodnight. Nothing here counts, times or fails.
import { BREATH, CENTER, DUSK, KEY_SPEED, RING_MAX_SPEED, RINGS, SETTLE_TOLERANCE, TITLE_DRIFT } from './config.js';
import { ringStartOffset } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_BREATH = 'breath';
export const PHASE_GOODNIGHT = 'goodnight';

/** Smallest signed difference between two angles, in degrees. */
export function angleDiff(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function createWorld(random) {
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({
      x: random() * 1280,
      y: random() * 620,
      r: 0.6 + random() * 1.5,
      twinkle: random() * Math.PI * 2,
      speed: 0.3 + random() * 0.7,
    });
  }
  const fireflies = [];
  for (let i = 0; i < 3; i++) {
    fireflies.push({ x: 560 + i * 80 + random() * 20, y: 96 + random() * 14, phase: random() * 6 });
  }

  const world = {
    phase: PHASE_TITLE,
    time: 0,
    // One ring per row: its present angle, the angle the player is asking for,
    // its start offset, and whether it has softly settled home.
    rings: RINGS.map((def) => {
      const offset = ringStartOffset(random);
      return {
        name: def.name,
        radius: def.radius,
        home: def.home,
        angle: offset,
        target: offset,
        settled: false,
        settleGlow: 0,
        lastDetent: Math.round(offset / 30),
      };
    }),
    selected: 1, // the house ring starts selected
    dragging: -1,
    dusk: 0,
    duskTarget: 0,
    moth: { angle: -35, drift: 0 },
    stars,
    fireflies,
    // The breathing cue: which breath (0..2) and where inside it (seconds).
    breath: { index: 0, t: 0, phase: 'in', done: false },
    settlePause: 0, // the quiet beat between the last ring settling and the breath
    hint: '',
    events: [], // one-frame events for audio: { kind: 'detent'|'settle'|'breath', ring, note }
  };
  refreshHint(world);
  return world;
}

export function refreshHint(world) {
  const settled = world.rings.filter((r) => r.settled).length;
  if (world.phase === PHASE_TITLE) world.hint = 'three rings turn around the moon — begin, slowly';
  else if (world.phase === PHASE_BREATH) world.hint = 'breathe with the light';
  else if (world.phase === PHASE_GOODNIGHT) world.hint = 'sleep well';
  else if (settled === 0) world.hint = 'drag a ring to turn it — bring its golden mark to the notch above';
  else if (settled === 1) world.hint = 'one ring rests — the night grows darker';
  else if (settled === 2) world.hint = 'two rings rest — almost night now';
  else world.hint = 'all three rings rest — the night is here';
}

export function beginSession(world) {
  if (world.phase !== PHASE_TITLE) return;
  world.phase = PHASE_PLAY;
  refreshHint(world);
}

export function beginAgain(world, random) {
  const fresh = createWorld(random);
  world.phase = fresh.phase;
  world.rings = fresh.rings;
  world.selected = fresh.selected;
  world.dragging = -1;
  world.dusk = 0;
  world.duskTarget = 0;
  world.moth = fresh.moth;
  world.stars = fresh.stars;
  world.fireflies = fresh.fireflies;
  world.breath = fresh.breath;
  world.settlePause = 0;
  world.events.length = 0;
  world.phase = PHASE_PLAY;
  refreshHint(world);
}

/** Turn a ring toward `targetAngle` (degrees). The ring itself never hurries. */
export function nudgeRing(world, index, targetAngle) {
  const ring = world.rings[index];
  if (!ring || ring.settled) return;
  ring.target = targetAngle;
}

/** A pointer drag: `angleDeg` is the pointer's angle around the moon. */
export function dragRingTo(world, index, angleDeg) {
  const ring = world.rings[index];
  if (!ring || ring.settled) return;
  // Keep the drag continuous across the -180/180 seam.
  const current = ring.target;
  ring.target = current + angleDiff(angleDeg, current);
}

/** Which ring (if any) a point at canvas coords (x, y) is touching. */
export function ringAtPoint(world, x, y) {
  const dx = x - CENTER.x;
  const dy = y - CENTER.y;
  const dist = Math.hypot(dx, dy);
  let best = -1;
  let bestGap = Infinity;
  world.rings.forEach((ring, i) => {
    const gap = Math.abs(dist - ring.radius);
    if (gap < 26 && gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  });
  return best;
}

export function pointAngle(x, y) {
  return (Math.atan2(y - CENTER.y, x - CENTER.x) * 180) / Math.PI + 90;
}

function settledCount(world) {
  return world.rings.filter((r) => r.settled).length;
}

export function updateWorld(world, dt) {
  world.time += dt;
  world.events.length = 0;

  if (world.phase === PHASE_TITLE) {
    // The title screen dreams: the rings drift on their own, very slowly.
    for (const ring of world.rings) {
      ring.angle = (ring.angle + TITLE_DRIFT * dt) % 360;
      ring.target = ring.angle;
    }
    world.moth.drift = Math.sin(world.time * 0.4) * 6;
    return;
  }

  if (world.phase === PHASE_PLAY) {
    for (let i = 0; i < world.rings.length; i++) {
      const ring = world.rings[i];
      if (ring.settled) {
        ring.settleGlow = Math.min(1, ring.settleGlow + dt * 1.5);
        continue;
      }
      // Ease toward the asked-for angle, never faster than the gentle cap.
      const diff = angleDiff(ring.target, ring.angle);
      const step = Math.max(-RING_MAX_SPEED * dt, Math.min(RING_MAX_SPEED * dt, diff));
      ring.angle += step;
      // A soft note each time the ring passes a 30-degree mark while turning.
      const detent = Math.round(ring.angle / 30);
      if (detent !== ring.lastDetent && Math.abs(step) > 0.01) {
        ring.lastDetent = detent;
        world.events.push({ kind: 'detent', ring: i });
      }
      // Close enough to home: settle, softly, with a chime.
      if (Math.abs(angleDiff(ring.home, ring.angle)) <= SETTLE_TOLERANCE && Math.abs(diff) < 12) {
        ring.angle = ring.home;
        ring.target = ring.home;
        ring.settled = true;
        ring.settleGlow = 0.2;
        world.events.push({ kind: 'settle', ring: i, note: RINGS[i].settleNote });
        world.duskTarget = settledCount(world) * DUSK.perRing;
        refreshHint(world);
        if (settledCount(world) === world.rings.length) world.settlePause = 1.6;
      }
    }
    // The moth drifts toward the moon as rings settle.
    const settleFrac = settledCount(world) / world.rings.length;
    world.moth.angle += (10 - world.moth.angle) * dt * 0.25;
    world.moth.drift = Math.sin(world.time * 0.5) * (8 - settleFrac * 5);
    world.dusk += (world.duskTarget - world.dusk) * Math.min(1, dt * 0.6);
    if (world.settlePause > 0) {
      world.settlePause -= dt;
      if (world.settlePause <= 0) {
        world.phase = PHASE_BREATH;
        world.duskTarget = settledCount(world) * DUSK.perRing + DUSK.breath;
        world.events.push({ kind: 'breath' });
        refreshHint(world);
      }
    }
    return;
  }

  if (world.phase === PHASE_BREATH) {
    world.dusk += (world.duskTarget - world.dusk) * Math.min(1, dt * 0.5);
    const b = world.breath;
    b.t += dt;
    const inhale = b.t < BREATH.inhale;
    b.phase = inhale ? 'in' : 'out';
    const cycle = BREATH.inhale + BREATH.exhale;
    if (b.t >= cycle) {
      b.t = 0;
      b.index += 1;
      if (b.index >= BREATH.count) {
        b.done = true;
        world.phase = PHASE_GOODNIGHT;
        refreshHint(world);
      }
    }
  }
}

/** 0..1 how far the breathing orb has opened (1 = full inhale). */
export function breathOpen(world) {
  const b = world.breath;
  if (b.phase === 'in') {
    const p = Math.min(1, b.t / BREATH.inhale);
    return 0.5 - 0.5 * Math.cos(p * Math.PI); // ease in and out, never a snap
  }
  const p = Math.min(1, (b.t - BREATH.inhale) / BREATH.exhale);
  return 0.5 + 0.5 * Math.cos(p * Math.PI);
}

export { KEY_SPEED };
