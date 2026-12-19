// render-scene.js — chase-camera projection and the painted archipelago:
// sky phases, sea, island cones with runway strips, target rings, storm cells.

import { clamp } from './flight-model.js';

export const PHASES = {
  dawn:    { skyTop: '#5b84b8', skyMid: '#f09a63', skyLow: '#ffe0ae', sea: '#1d5f73', seaHi: '#3f9db5', sun: '#ffdf9e', fog: 'rgba(232,150,100,' },
  morning: { skyTop: '#2f7fc4', skyMid: '#7ec8e3', skyLow: '#dff3f7', sea: '#166b8a', seaHi: '#4fb3c9', sun: '#fff6d8', fog: 'rgba(190,225,240,' },
  golden:  { skyTop: '#3a5a9c', skyMid: '#f2a65a', skyLow: '#ffe3ae', sea: '#1a6a7d', seaHi: '#57b8a2', sun: '#ffe9a8', fog: 'rgba(245,190,120,' },
  dusk:    { skyTop: '#232946', skyMid: '#8e5ea2', skyLow: '#f2a65a', sea: '#173f5f', seaHi: '#2e7d9b', sun: '#ffb37e', fog: 'rgba(160,120,170,' },
};

export function makeCamera(plane, clock, view = 'chase') {
  if (view === 'cockpit') {
    // At the pilot's eyes, pitched a touch down so the strip and its
    // approach lights sit in the glass on final instead of under the nose.
    return {
      x: plane.x - Math.sin(plane.heading) * 12,
      z: plane.z + Math.cos(plane.heading) * 12,
      y: plane.y + 12,
      heading: plane.heading, pitch: plane.pitch * 0.7 - 0.045,
      bank: plane.bank * 0.65, clock,
    };
  }
  // Camera trails behind and above, easing toward the nose so it never fights.
  const back = 150, up = 52;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    z: plane.z + Math.cos(plane.heading) * back,
    y: plane.y + up,
    heading: plane.heading, pitch: plane.pitch * 0.55,
    bank: plane.bank * 0.42, clock,
  };
}

export function project(camera, width, height, x, y, z) {
  const dx = x - camera.x, dy = y - camera.y, dz = z - camera.z;
  const sinH = Math.sin(camera.heading), cosH = Math.cos(camera.heading);
  const forward = dx * sinH - dz * cosH;
  const right = dx * cosH + dz * sinH;
  if (forward < 18) return null;
  const focal = height * 1.18;
  const horizon = height * 0.46 - camera.pitch * height * 0.55;
  const sx = width / 2 + (right / forward) * focal;
  const sy = horizon - (dy / forward) * focal;
  // Roll the whole world a little against the bank, like a real chase view.
  const cx = width / 2, cy = height * 0.52;
  const cosB = Math.cos(-camera.bank), sinB = Math.sin(-camera.bank);
  return {
    x: cx + (sx - cx) * cosB - (sy - cy) * sinB,
    y: cy + (sx - cx) * sinB + (sy - cy) * cosB,
    depth: forward, scale: focal / forward,
  };
}

export function drawSkyAndSea(ctx, width, height, camera, phase, plane) {
  const p = PHASES[phase] || PHASES.morning;
  const horizon = height * 0.46 - camera.pitch * height * 0.55 + plane.bank * 26;
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 40));
  sky.addColorStop(0, p.skyTop); sky.addColorStop(0.62, p.skyMid); sky.addColorStop(1, p.skyLow);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);

  // Sun with a halo, placed by heading so turning sweeps it across the glass.
  const sunBearing = wrapPi(0.9 - camera.heading);
  if (Math.abs(sunBearing) < 1.15) {
    const sx = width / 2 + Math.tan(sunBearing) * height * 1.18;
    const sy = horizon - height * 0.30;
    const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
    halo.addColorStop(0, p.sun); halo.addColorStop(0.18, 'rgba(255,230,170,0.75)');
    halo.addColorStop(1, 'rgba(255,230,170,0)');
    ctx.fillStyle = halo; ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.fillStyle = p.sun;
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
  }

  drawCloudBands(ctx, width, height, camera, horizon, phase);

  // Sea: gradient plus projected wave lanes that stream past with speed.
  const sea = ctx.createLinearGradient(0, horizon, 0, height);
  sea.addColorStop(0, p.seaHi); sea.addColorStop(0.25, p.sea); sea.addColorStop(1, shade(p.sea, -34));
  ctx.fillStyle = sea;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.lineTo(width, horizon);
  ctx.lineTo(width, height); ctx.lineTo(0, height); ctx.closePath(); ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 2;
  for (let lane = -7; lane <= 7; lane++) {
    ctx.beginPath();
    let started = false;
    for (let d = 240; d <= 5200; d += 420) {
      const wx = plane.x + Math.sin(plane.heading) * d + Math.cos(plane.heading) * lane * 460;
      const wz = plane.z - Math.cos(plane.heading) * d + Math.sin(plane.heading) * lane * 460;
      const pt = project(camera, width, height, wx, 0, wz);
      if (!pt) continue;
      if (!started) { ctx.moveTo(pt.x, pt.y); started = true; } else ctx.lineTo(pt.x, pt.y);
    }
    if (started) ctx.stroke();
  }
  // Sun glitter path on the water.
  ctx.fillStyle = 'rgba(255,225,160,0.16)';
  for (let i = 0; i < 26; i++) {
    const d = 500 + i * 190;
    const wobble = Math.sin(i * 12.9898) * 260;
    const wx = plane.x + Math.sin(plane.heading + 0.24) * d + Math.cos(plane.heading) * wobble;
    const wz = plane.z - Math.cos(plane.heading + 0.24) * d + Math.sin(plane.heading) * wobble;
    const pt = project(camera, width, height, wx, 0, wz);
    if (pt) ctx.fillRect(pt.x - 30 * pt.scale, pt.y, 60 * pt.scale, 3);
  }
  return horizon;
}

function drawCloudBands(ctx, width, height, camera, horizon, phase) {
  const tint = phase === 'dusk' || phase === 'dawn' ? 'rgba(255,205,180,0.85)' : 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 22; i++) {
    const bearing = wrapPi(i * 2.399 - camera.heading);
    if (Math.abs(bearing) > 1.25) continue;
    const sx = width / 2 + Math.tan(bearing) * height * 1.18;
    const sy = horizon - 60 - ((i * 67) % 240);
    const w = 90 + ((i * 53) % 150);
    ctx.fillStyle = tint;
    for (const [ox, oy, r] of [[0, 0, 0.42], [-0.34, 0.1, 0.3], [0.36, 0.08, 0.32], [0.05, -0.16, 0.3]]) {
      ctx.beginPath();
      ctx.ellipse(sx + ox * w, sy + oy * w * 0.4, w * r, w * r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawIsland(ctx, width, height, camera, strip, phase, isTarget, clock, showLabel = true) {
  const centre = project(camera, width, height, strip.x, 0, strip.z);
  if (!centre || centre.depth > 15000) return;
  // Shoreline ring and shaded cone, drawn far side first by the caller.
  const rim = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const rr = strip.radius * (0.86 + 0.16 * Math.sin(a * 3 + strip.id * 2.1));
    rim.push(project(camera, width, height, strip.x + Math.cos(a) * rr, 6, strip.z + Math.sin(a) * rr));
  }
  if (rim.some((p) => !p)) return;
  ctx.fillStyle = '#e8d29a'; // sand rim
  polygon(ctx, rim); ctx.fill();
  const inner = rim.map((p) => ({ x: centre.x + (p.x - centre.x) * 0.9, y: centre.y + (p.y - centre.y) * 0.9 - 5 * centre.scale }));
  const green = ctx.createLinearGradient(0, centre.y - strip.peak * centre.scale, 0, centre.y + 30);
  green.addColorStop(0, `hsl(${strip.hue} 42% 34%)`);
  green.addColorStop(1, `hsl(${strip.hue} 48% 22%)`);
  ctx.fillStyle = green; polygon(ctx, inner); ctx.fill();

  const peak = project(camera, width, height, strip.x + strip.radius * 0.22, strip.peak, strip.z - strip.radius * 0.14);
  if (peak && strip.peak > 130) {
    ctx.fillStyle = `hsl(${strip.hue} 38% 27%)`;
    ctx.beginPath();
    ctx.moveTo(inner[2].x, inner[2].y); ctx.lineTo(peak.x, peak.y); ctx.lineTo(inner[9].x, inner[9].y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(peak.x - 34 * centre.scale, peak.y + 42 * centre.scale);
    ctx.lineTo(peak.x, peak.y);
    ctx.lineTo(peak.x + 34 * centre.scale, peak.y + 42 * centre.scale);
    ctx.closePath(); ctx.fill();
  }
  drawRunwayStrip(ctx, width, height, camera, strip, isTarget, clock);
  // Palm clusters as dark green fans near the shore.
  ctx.strokeStyle = `hsl(${strip.hue} 55% 20%)`; ctx.lineWidth = clamp(centre.scale * 4, 1.2, 4);
  for (let k = 0; k < 7; k++) {
    const a = k * 0.95 + strip.id;
    const base = project(camera, width, height,
      strip.x + Math.cos(a) * strip.radius * 0.62, 30, strip.z + Math.sin(a) * strip.radius * 0.62);
    if (!base) continue;
    const h = clamp(52 * centre.scale, 6, 54);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x + h * 0.24, base.y - h); ctx.stroke();
    for (let f = -2; f <= 2; f++) {
      ctx.beginPath();
      ctx.moveTo(base.x + h * 0.24, base.y - h);
      ctx.quadraticCurveTo(base.x + h * 0.24 + f * h * 0.34, base.y - h * 1.24,
        base.x + h * 0.24 + f * h * 0.52, base.y - h * 0.92);
      ctx.stroke();
    }
  }
  // Name only the goal island, close enough to read and fully inside the
  // frame: edge-clipped half-names and stray labels read as rendering bugs.
  const labelY = centre.y - strip.peak * centre.scale - 12;
  if (showLabel && isTarget && centre.depth < 2600 && centre.x > 110 && centre.x < width - 110 && labelY > 78) {
    ctx.font = `700 ${clamp(centre.scale * 26, 12, 21)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,26,38,0.55)';
    const label = strip.name.toUpperCase();
    const lw = ctx.measureText(label).width;
    ctx.fillRect(centre.x - lw / 2 - 7, labelY - 17, lw + 14, 23);
    ctx.fillStyle = isTarget ? '#ffd166' : '#eaf6fb';
    ctx.fillText(label, centre.x, labelY);
  }
}

export function drawRunwayStrip(ctx, width, height, camera, strip, isTarget, clock) {
  const head = (strip.runwayHeading * Math.PI) / 180;
  const dirX = Math.sin(head), dirZ = -Math.cos(head);
  const sideX = Math.cos(head), sideZ = Math.sin(head);
  const corner = (along, side) => project(camera, width, height,
    strip.x + dirX * along + sideX * side, 30, strip.z + dirZ * along + sideZ * side);
  const quad = [corner(-340, -46), corner(340, -46), corner(340, 46), corner(-340, 46)];
  if (quad.some((p) => !p)) return;
  ctx.fillStyle = '#3d4450'; polygon(ctx, quad); ctx.fill();
  ctx.strokeStyle = isTarget ? '#ffd166' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = isTarget ? 4 : 2; polygon(ctx, quad); ctx.stroke();
  // Centreline dashes and threshold bars.
  ctx.strokeStyle = '#f5f7fa'; ctx.lineWidth = 3;
  for (let along = -300; along < 320; along += 84) {
    const a = corner(along, 0), b = corner(along + 48, 0);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  // Approach lights blink toward the pilot when this strip is the goal:
  // a sequenced row running out from the threshold, a green threshold bar,
  // and white edge lights down both sides so the strip reads on final.
  if (isTarget) {
    for (let k = 1; k <= 7; k++) {
      const p = corner(-340 - k * 46, 0);
      if (!p) continue;
      const on = Math.floor(clock * 2.4 + k) % 7 === 0;
      ctx.fillStyle = on ? '#ffe66d' : 'rgba(255,230,109,0.55)';
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 8, 3, 10), 0, Math.PI * 2); ctx.fill();
    }
    for (let side = -40; side <= 40; side += 16) {
      const p = corner(-340, side);
      if (!p) continue;
      ctx.fillStyle = '#51ff8a';
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 7, 2.5, 8), 0, Math.PI * 2); ctx.fill();
    }
    for (let along = -300; along <= 340; along += 80) {
      for (const side of [-52, 52]) {
        const p = corner(along, side);
        if (!p) continue;
        ctx.fillStyle = 'rgba(255,246,200,0.9)';
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 5, 2, 6), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

export function drawTargetRing(ctx, width, height, camera, ring, isNext, clock) {
  const centre = project(camera, width, height, ring.x, ring.y, ring.z);
  if (!centre || centre.depth > 9000) return;
  const r = ring.radius * centre.scale;
  if (r < 3) return;
  const pulse = isNext ? 1 + Math.sin(clock * 5) * 0.05 : 1;
  ctx.lineWidth = clamp(r * 0.14, 2, 15);
  ctx.strokeStyle = ring.threaded ? 'rgba(120,255,170,0.5)' : isNext ? '#ffd166' : 'rgba(255,209,102,0.72)';
  ctx.beginPath(); ctx.ellipse(centre.x, centre.y, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = clamp(r * 0.05, 1, 5);
  ctx.strokeStyle = ring.threaded ? 'rgba(120,255,170,0.35)' : 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(centre.x, centre.y, r * 0.82, r * 0.77, 0, 0, Math.PI * 2); ctx.stroke();
  // Guide chevrons point the way through the hoop.
  if (isNext && r > 26) {
    ctx.fillStyle = '#ffd166';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(centre.x + s * r * 1.28, centre.y - r * 0.22);
      ctx.lineTo(centre.x + s * r * 1.02, centre.y);
      ctx.lineTo(centre.x + s * r * 1.28, centre.y + r * 0.22);
      ctx.closePath(); ctx.fill();
    }
  }
}

export function drawStormCell(ctx, width, height, camera, storm, clock) {
  const centre = project(camera, width, height, storm.x, storm.top * 0.72, storm.z);
  if (!centre || centre.depth > 7500) return;
  // Painted well inside its weather radius: a cell is a hazard to read and
  // route around, not a wall that swallows the whole frame from afar.
  const w = storm.radius * centre.scale * 0.48;
  if (w < 8) return;
  // Rain shaft under a bruised cloud tower, lightning flicker inside.
  const shaft = ctx.createLinearGradient(0, centre.y, 0, centre.y + w * 0.85);
  shaft.addColorStop(0, 'rgba(52,64,92,0.42)'); shaft.addColorStop(1, 'rgba(52,64,92,0.04)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(centre.x - w * 0.62, centre.y + w * 0.1);
  ctx.lineTo(centre.x + w * 0.62, centre.y + w * 0.1);
  ctx.lineTo(centre.x + w * 0.85, centre.y + w * 0.95);
  ctx.lineTo(centre.x - w * 0.85, centre.y + w * 0.95);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(200,220,255,0.35)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const ox = ((i * 37 + Math.floor(clock * 9) * 13) % 100) / 100 - 0.5;
    ctx.beginPath();
    ctx.moveTo(centre.x + ox * w * 1.2, centre.y + w * 0.16);
    ctx.lineTo(centre.x + ox * w * 1.34 - w * 0.05, centre.y + w * 0.8);
    ctx.stroke();
  }
  for (const [ox, oy, r, tone] of [[0, 0, 0.62, 'rgba(60,70,102,0.88)'], [-0.42, 0.14, 0.44, 'rgba(50,60,88,0.88)'], [0.44, 0.12, 0.46, 'rgba(69,79,112,0.88)'], [0.02, -0.3, 0.42, 'rgba(82,93,128,0.88)']]) {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.ellipse(centre.x + ox * w, centre.y + oy * w * 0.5, w * r, w * r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (Math.sin(clock * 2.7 + storm.id * 3.1) > 0.965) {
    ctx.strokeStyle = '#fff6b7'; ctx.lineWidth = 3;
    ctx.beginPath();
    let lx = centre.x, ly = centre.y + w * 0.1;
    ctx.moveTo(lx, ly);
    for (let s = 0; s < 4; s++) { lx += (s % 2 ? -1 : 1) * w * 0.07; ly += w * 0.2; ctx.lineTo(lx, ly); }
    ctx.stroke();
  }
}

export function drawCargoZone(ctx, width, height, camera, zone, clock, isActive = true) {
  const centre = project(camera, width, height, zone.x, 26, zone.z);
  if (!centre || centre.depth > 8000) return;
  const r = zone.radius * centre.scale;
  if (r < 4) return;
  // Only the active field shouts; the rest are faint marks on the ground so
  // one target reads at a glance and no stray DROP label floats elsewhere.
  ctx.strokeStyle = zone.delivered
    ? 'rgba(120,255,170,0.8)'
    : isActive ? '#ff8fa3' : 'rgba(255,143,163,0.35)';
  ctx.lineWidth = clamp(r * 0.09, 2, 8);
  ctx.beginPath(); ctx.ellipse(centre.x, centre.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  if (isActive) {
    ctx.beginPath(); ctx.ellipse(centre.x, centre.y, r * 0.55, r * 0.19, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (!isActive) return;
  ctx.font = `800 ${clamp(r * 0.5, 13, 28)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const labelY = centre.y - r * 0.42;
  const lw = ctx.measureText('DROP').width;
  ctx.fillStyle = 'rgba(10,26,38,0.62)';
  ctx.fillRect(centre.x - lw / 2 - 8, labelY - clamp(r * 0.5, 13, 28), lw + 16, clamp(r * 0.5, 13, 28) + 8);
  ctx.fillStyle = '#ffd6dd';
  ctx.fillText('DROP', centre.x, labelY);
}

export function drawRescueBeacon(ctx, width, height, camera, beacon, clock) {
  const base = project(camera, width, height, beacon.x, 20, beacon.z);
  const top = project(camera, width, height, beacon.x, beacon.y + 320, beacon.z);
  if (!base || !top) return;
  const beam = ctx.createLinearGradient(0, top.y, 0, base.y);
  beam.addColorStop(0, 'rgba(255,80,80,0)');
  beam.addColorStop(1, `rgba(255,80,80,${0.35 + Math.sin(clock * 4) * 0.18})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(top.x - 7, top.y); ctx.lineTo(top.x + 7, top.y);
  ctx.lineTo(base.x + 52 * base.scale, base.y); ctx.lineTo(base.x - 52 * base.scale, base.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5252';
  ctx.beginPath(); ctx.arc(top.x, top.y, 9 + Math.sin(clock * 4) * 3, 0, Math.PI * 2); ctx.fill();
}

function polygon(ctx, points) {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

function wrapPi(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amount, 0, 255);
  const g = clamp(((n >> 8) & 255) + amount, 0, 255);
  const b = clamp((n & 255) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}
