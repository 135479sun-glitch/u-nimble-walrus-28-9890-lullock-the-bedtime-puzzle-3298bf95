// Lullock's sound: nothing recorded, nothing fetched — two soft sine tones
// and gentle plucks, all made by the Web Audio API. The sound quiets as the
// dusk deepens, and it never plays until the player begins (a browser gesture).
import { RINGS } from './config.js';

const PENTATONIC = [392.0, 440.0, 523.25, 587.33, 659.25];

export function createAudio() {
  return {
    ctx: null,
    master: null,
    droneGain: null,
    enabled: true,
    started: false,
    detentCount: 0,
  };
}

/** Start the audio graph. Call only from a user gesture. */
export function startAudio(audio) {
  if (audio.started) return;
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    audio.ctx = ctx;
    audio.master = ctx.createGain();
    audio.master.gain.value = 0.9;
    audio.master.connect(ctx.destination);
    // The night drone: a low fifth, heard more than noticed.
    audio.droneGain = ctx.createGain();
    audio.droneGain.gain.value = 0.05;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.connect(audio.droneGain);
    audio.droneGain.connect(audio.master);
    for (const freq of [110.0, 164.81]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
    }
    audio.started = true;
  } catch {
    // No audio is fine: Lullock is a quiet game either way.
    audio.ctx = null;
  }
}

/** The master volume follows the dusk: the deeper the night, the quieter the sound. */
export function setDuskLevel(audio, dusk) {
  if (!audio.ctx || !audio.master) return;
  const level = audio.enabled ? 0.9 * (1 - 0.62 * dusk) : 0;
  audio.master.gain.setTargetAtTime(level, audio.ctx.currentTime, 0.8);
}

export function setEnabled(audio, enabled) {
  audio.enabled = enabled;
  if (audio.ctx && audio.master) {
    audio.master.gain.setTargetAtTime(enabled ? 0.9 : 0, audio.ctx.currentTime, 0.2);
  }
}

/** One soft pluck: a sine that blooms and fades, never a click. */
function pluck(audio, freq, gainValue, decay) {
  if (!audio.ctx || !audio.master || !audio.enabled) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(gainValue, t + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + decay + 0.1);
}

/** Play the frame's sound events: a whisper of a note per detent, a chord on settle. */
export function playEvents(audio, events, dusk) {
  if (!audio.ctx) return;
  for (const event of events) {
    if (event.kind === 'detent') {
      // Rarely, and very quietly: most detents pass in silence.
      audio.detentCount += 1;
      if (audio.detentCount % 3 === 0) {
        const note = PENTATONIC[(audio.detentCount / 3) % PENTATONIC.length | 0];
        pluck(audio, note, 0.018 * (1 - dusk * 0.5), 1.4);
      }
    } else if (event.kind === 'settle') {
      pluck(audio, event.note, 0.07, 2.6);
      pluck(audio, event.note * 1.5, 0.04, 2.2);
    } else if (event.kind === 'breath') {
      pluck(audio, 392.0, 0.05, 3.5);
      pluck(audio, 523.25, 0.035, 3.0);
    }
  }
}

export { RINGS };
