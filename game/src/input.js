// Pointer and keyboard input for Lullock. Dragging a ring turns it; the world
// itself caps how fast it can follow, so a hurried drag still turns slowly.
// Arrow keys nudge the selected ring; 1, 2, 3 select a ring; Enter begins.
import { KEY_SPEED } from './config.js';
import { dragRingTo, pointAngle, ringAtPoint } from './world.js';

export const ACTION_BEGIN = 'begin';
export const ACTION_TOGGLE_SOUND = 'toggle-sound';
export const ACTION_AGAIN = 'again';

export function createInput(canvas, world, hooks) {
  const state = { keys: new Set(), pointerAngle: 0, dragging: false };
  const rect = () => canvas.getBoundingClientRect();

  function toCanvas(event) {
    const r = rect();
    return {
      x: ((event.clientX - r.left) / r.width) * 1280,
      y: ((event.clientY - r.top) / r.height) * 800,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (world.phase !== 'play') return;
    const p = toCanvas(event);
    const ring = ringAtPoint(world, p.x, p.y);
    if (ring >= 0) {
      world.selected = ring;
      world.dragging = ring;
      state.dragging = true;
      state.pointerAngle = pointAngle(p.x, p.y);
      canvas.setPointerCapture(event.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.dragging || world.dragging < 0) return;
    const p = toCanvas(event);
    const angle = pointAngle(p.x, p.y);
    dragRingTo(world, world.dragging, angle);
    state.pointerAngle = angle;
  });

  function endDrag() {
    state.dragging = false;
    world.dragging = -1;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      if (world.phase === 'title') hooks.onBegin();
      else if (world.phase === 'goodnight') hooks.onAgain();
      event.preventDefault();
      return;
    }
    if (event.key >= '1' && event.key <= '3') {
      const index = Number(event.key) - 1;
      if (world.rings[index] && !world.rings[index].settled) world.selected = index;
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      state.keys.add(event.key);
      event.preventDefault();
    }
    if (event.key.toLowerCase() === 'm') hooks.onToggleSound();
  });
  window.addEventListener('keyup', (event) => {
    state.keys.delete(event.key);
  });

  // Arrow keys turn the selected ring, slowly, while held.
  function pollKeys(dt) {
    if (world.phase !== 'play') return;
    const ring = world.rings[world.selected];
    if (!ring || ring.settled) return;
    let dir = 0;
    if (state.keys.has('ArrowRight')) dir += 1;
    if (state.keys.has('ArrowLeft')) dir -= 1;
    if (dir !== 0) {
      ring.target = ring.target + dir * KEY_SPEED * dt;
    }
  }

  return { pollKeys };
}
