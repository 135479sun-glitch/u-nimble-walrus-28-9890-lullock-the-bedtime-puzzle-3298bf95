// Lullock's painting: a night sky that darkens as the puzzle settles, drawn fresh
// every frame on one canvas. Everything is drawn code — no images, no fonts fetched.
import { BREATH, CENTER, FIELD, FONT, FONT_UI, PALETTE } from './config.js';
import { breathOpen } from './world.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, ox: 0, oy: 0 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const s = Math.min(w / FIELD.width, h / FIELD.height);
    view.scale = s * dpr;
    view.ox = (canvas.width - FIELD.width * view.scale) / 2;
    view.oy = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function frame(world) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0a20';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    drawSky(world);
    drawStars(world);
    drawMoon(world);
    drawRings(world);
    drawMoth(world);
    drawHill(world);
    drawFireflies(world);
    drawDusk(world);
    if (world.phase === 'breath' || world.phase === 'goodnight') drawBreath(world);
    drawVignette();
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function mixColor(c1, c2, t) {
    return [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
  }
  function hex(rgb) {
    return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  }
  function parse(hexStr) {
    return [1, 3, 5].map((i) => parseInt(hexStr.slice(i, i + 2), 16));
  }

  function drawSky(world) {
    const d = world.dusk;
    const top = hex(mixColor(parse(PALETTE.skyTop[0]), parse(PALETTE.skyTop[1]), d));
    const bottom = hex(mixColor(parse(PALETTE.skyBottom[0]), parse(PALETTE.skyBottom[1]), d));
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawStars(world) {
    const d = world.dusk;
    for (const s of world.stars) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(world.time * s.speed + s.twinkle));
      const alpha = (0.35 + 0.65 * d) * tw;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon(world) {
    const fade = world.phase === 'breath' || world.phase === 'goodnight' ? 0.35 : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    const glow = ctx.createRadialGradient(CENTER.x, CENTER.y, 40, CENTER.x, CENTER.y, 190);
    glow.addColorStop(0, PALETTE.moonGlow);
    glow.addColorStop(1, 'rgba(244, 232, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(CENTER.x - 190, CENTER.y - 190, 380, 380);
    // A crescent: a full disc with a dark disc bitten out of it.
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hex(mixColor(parse(PALETTE.skyTop[0]), parse(PALETTE.skyTop[1]), world.dusk));
    ctx.beginPath();
    ctx.arc(CENTER.x + 26, CENTER.y - 14, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRings(world) {
    world.rings.forEach((ring, i) => {
      drawRingTrack(world, ring, i);
      drawRingMotifs(world, ring, i);
      drawRingMark(world, ring, i);
    });
  }

  function drawRingTrack(world, ring, index) {
    ctx.save();
    ctx.strokeStyle = PALETTE.ringTrack;
    ctx.lineWidth = index === world.selected && world.phase === 'play' ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    // The notch at the top: where the golden mark must come to rest.
    const notchGlow = ring.settled ? 0.9 : 0.5 + 0.3 * Math.sin(world.time * 1.2);
    ctx.globalAlpha = notchGlow;
    ctx.fillStyle = PALETTE.notch;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y - ring.radius, ring.settled ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function motifAngle(deg) {
    return ((deg - 90) * Math.PI) / 180;
  }
  function motifPos(ring, localDeg) {
    const a = motifAngle(localDeg + ring.angle);
    return { x: CENTER.x + Math.cos(a) * ring.radius, y: CENTER.y + Math.sin(a) * ring.radius };
  }

  function drawStarShape(x, y, r, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a + Math.PI / 4) * r * 0.28, y + Math.sin(a + Math.PI / 4) * r * 0.28);
    }
    ctx.fill();
    ctx.restore();
  }

  function drawRingMotifs(world, ring, index) {
    const d = world.dusk;
    if (ring.name === 'stars') {
      // Eight stars of varied size, one bright north star that belongs at the top.
      for (let k = 0; k < 8; k++) {
        const p = motifPos(ring, k * 45);
        const isNorth = k === 0;
        drawStarShape(p.x, p.y, isNorth ? 13 : 6 + (k % 3) * 2, 0.5 + 0.5 * d + (isNorth ? 0.25 : 0));
      }
    } else if (ring.name === 'house') {
      // A tiny house with one lit window, a pine, and a lantern — a hamlet on a ring.
      drawHouseAt(motifPos(ring, 180), ring.angle + 180, d);
      drawPineAt(motifPos(ring, 300), ring.angle + 300, d);
      drawLanternAt(motifPos(ring, 60), ring.angle + 60, d);
    } else if (ring.name === 'moth') {
      // The moth rides the inner ring, wings open, drifting toward the moon.
      const p = motifPos(ring, 20 + world.moth.drift * 0.4);
      drawMothAt(p.x, p.y, ring.angle + 20, world);
    }
    void index;
  }

  function drawHouseAt(p, angleDeg, dusk) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(((angleDeg + 90) * Math.PI) / 180);
    ctx.fillStyle = PALETTE.houseWall;
    ctx.fillRect(-16, -6, 32, 22);
    ctx.fillStyle = PALETTE.houseRoof;
    ctx.beginPath();
    ctx.moveTo(-20, -6);
    ctx.lineTo(0, -22);
    ctx.lineTo(20, -6);
    ctx.closePath();
    ctx.fill();
    // The one lit window dims as the night deepens.
    ctx.globalAlpha = 1 - dusk * 0.75;
    ctx.fillStyle = PALETTE.windowLit;
    ctx.fillRect(-5, 2, 10, 10);
    ctx.restore();
  }

  function drawPineAt(p, angleDeg, _dusk) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(((angleDeg + 90) * Math.PI) / 180);
    ctx.fillStyle = PALETTE.pine;
    for (let i = 0; i < 3; i++) {
      const w = 22 - i * 5;
      const y = 8 - i * 10;
      ctx.beginPath();
      ctx.moveTo(-w / 2, y);
      ctx.lineTo(0, y - 16);
      ctx.lineTo(w / 2, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(-2, 8, 4, 8);
    ctx.restore();
  }

  function drawLanternAt(p, angleDeg, dusk) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(((angleDeg + 90) * Math.PI) / 180);
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(1.5 + dusk);
    ctx.strokeStyle = PALETTE.ringGold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.windowLit;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMothAt(x, y, _angle, world) {
    const flap = Math.sin(world.time * 2.2) * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = PALETTE.mothGlow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.mothWing;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.5 + flap));
      ctx.beginPath();
      ctx.ellipse(side * 10, 0, 12, 7, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#6b5a8a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMoth(world) {
    // The moth's glow trail: a soft arc from its ring toward the moon, growing
    // brighter as the puzzle settles.
    const settled = world.rings.filter((r) => r.settled).length;
    if (settled === 0) return;
    ctx.save();
    ctx.globalAlpha = 0.1 * settled;
    ctx.strokeStyle = PALETTE.mothGlow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, 100, -Math.PI / 2, -Math.PI / 2 + settled * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawRingMark(world, ring, index) {
    // The golden mark the player brings to the notch; it glows once home.
    const p = motifPos(ring, 0);
    ctx.save();
    ctx.fillStyle = PALETTE.ringGold;
    ctx.shadowColor = PALETTE.ringGold;
    ctx.shadowBlur = ring.settled ? 16 : 6;
    ctx.globalAlpha = ring.settled ? 1 : 0.85;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ring.settled ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    void index;
  }

  function drawHill(world) {
    // A quiet hill at the foot of the scene, with one more pine keeping watch.
    ctx.save();
    ctx.fillStyle = PALETTE.hill;
    ctx.beginPath();
    ctx.moveTo(0, 800);
    ctx.lineTo(0, 742);
    ctx.quadraticCurveTo(420, 700, 700, 726);
    ctx.quadraticCurveTo(1020, 752, 1280, 716);
    ctx.lineTo(1280, 800);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    drawPineAt({ x: 1050, y: 716 }, 0, world.dusk);
    drawPineAt({ x: 180, y: 736 }, 0, world.dusk);
  }

  function drawFireflies(world) {
    // Three fireflies above the moon: one lights for each ring that rests.
    const settled = world.rings.filter((r) => r.settled).length;
    world.fireflies.forEach((f, i) => {
      const lit = i < settled;
      const glow = lit ? 0.6 + 0.4 * Math.sin(world.time * 2 + f.phase) : 0.14;
      ctx.save();
      ctx.globalAlpha = glow;
      ctx.fillStyle = PALETTE.firefly;
      ctx.shadowColor = PALETTE.firefly;
      ctx.shadowBlur = lit ? 12 : 0;
      ctx.beginPath();
      ctx.arc(f.x + Math.sin(world.time * 0.6 + f.phase) * 8, f.y, lit ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawDusk(world) {
    if (world.dusk <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = world.dusk * 0.55;
    ctx.fillStyle = PALETTE.dusk;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.restore();
  }

  function drawBreath(world) {
    // The closing breath: one soft orb that opens as you breathe in and
    // closes as you breathe out, over the dimmed moon.
    const open = breathOpen(world);
    const r = 46 + open * 72;
    const b = world.breath;
    ctx.save();
    const glow = ctx.createRadialGradient(CENTER.x, CENTER.y, 10, CENTER.x, CENTER.y, r + 60);
    glow.addColorStop(0, `rgba(244, 232, 200, ${0.28 + open * 0.22})`);
    glow.addColorStop(1, 'rgba(244, 232, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(CENTER.x - r - 80, CENTER.y - r - 80, (r + 80) * 2, (r + 80) * 2);
    ctx.strokeStyle = 'rgba(242, 236, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.font = `300 30px ${FONT}`;
    const label = world.phase === 'goodnight' ? '' : b.phase === 'in' ? 'breathe in' : 'breathe out';
    if (label) ctx.fillText(label, CENTER.x, CENTER.y + 8);
    if (world.phase === 'breath') {
      ctx.font = `15px ${FONT_UI}`;
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`breath ${Math.min(b.index + 1, BREATH.count)} of ${BREATH.count}`, CENTER.x, CENTER.y + r + 34);
    }
    ctx.restore();
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(640, 400, 320, 640, 400, 720);
    g.addColorStop(0, 'rgba(5, 4, 16, 0)');
    g.addColorStop(1, 'rgba(5, 4, 16, 0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  return { frame };
}
