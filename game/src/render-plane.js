// render-plane.js — the mail plane herself: built from fuselage, wing, tail,
// spinning prop and lit windows, banked and pitched with the flight model.
// Plus the cockpit frame for the C-key view, instruments flown not drawn.

export function drawMailPlane(ctx, width, height, plane, clock, view) {
  if (view === 'cockpit') { drawCockpitFrame(ctx, width, height, plane, clock); return; }
  const cx = width / 2;
  // Lower-third chase framing: the plane spans about 36% of the frame width
  // so the ring, the next rings and the strip stay in the same sightline.
  const cy = height * 0.665 - plane.pitch * height * 0.10;
  const size = Math.min(width, height) * 0.19;
  const shake = plane.turbulence * 7;
  ctx.save();
  ctx.translate(cx + Math.sin(clock * 31) * shake, cy + Math.cos(clock * 27) * shake);
  ctx.rotate(plane.bank * 0.86);
  const s = size / 100;

  // Shadow of the airframe on the sea far below, sold by altitude.
  ctx.restore();
  drawPlaneShadow(ctx, width, height, plane);
  ctx.save();
  ctx.translate(cx + Math.sin(clock * 31) * shake, cy + Math.cos(clock * 27) * shake);
  ctx.rotate(plane.bank * 0.86);

  // Tail feathers first, behind the fuselage.
  ctx.fillStyle = '#c73e54';
  wingShape(ctx, s, -52, -6, -96, 16, -88, 30, -46, 14);   // left tailplane
  wingShape(ctx, s, 52, -6, 96, 16, 88, 30, 46, 14);       // right tailplane
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();                                          // vertical fin
  ctx.moveTo(-7 * s, 6 * s); ctx.lineTo(0, -46 * s); ctx.lineTo(9 * s, 8 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 ${13 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('TL', 1 * s, -16 * s);

  // Main wing, swept and striped, flexing a touch with bank load.
  const flex = Math.abs(plane.bank) * 9;
  const wingGrad = ctx.createLinearGradient(-150 * s, 0, 150 * s, 0);
  wingGrad.addColorStop(0, '#f4a259'); wingGrad.addColorStop(0.5, '#f7c873'); wingGrad.addColorStop(1, '#f4a259');
  ctx.fillStyle = wingGrad;
  wingShape(ctx, s, -18, -16, -152, 6 - flex, -146, 26 - flex, -16, 16);
  wingShape(ctx, s, 18, -16, 152, 6 - flex, 146, 26 - flex, 16, 16);
  ctx.fillStyle = '#c73e54';
  wingShape(ctx, s, -152, 6 - flex, -122, 2 - flex * 0.8, -118, 20 - flex * 0.8, -146, 26 - flex);
  wingShape(ctx, s, 152, 6 - flex, 122, 2 - flex * 0.8, 118, 20 - flex * 0.8, 146, 26 - flex);
  // Ailerons deflect against the roll the pilot asked for.
  ctx.fillStyle = '#8c2f42';
  const ail = plane.bank * 16;
  wingShape(ctx, s, -118, 20 - flex * 0.8, -70, 14, -70, 24 + ail * 0.4, -118, 29 - flex * 0.8 + ail * 0.4);
  wingShape(ctx, s, 118, 20 - flex * 0.8, 70, 14, 70, 24 - ail * 0.4, 118, 29 - flex * 0.8 - ail * 0.4);
  // Navigation lights: red port, green starboard, strobe on the tail.
  glowDot(ctx, -150 * s, (14 - flex) * s, 5 * s, '#ff3b30');
  glowDot(ctx, 150 * s, (14 - flex) * s, 5 * s, '#30d158');
  if (Math.floor(clock * 1.6) % 2 === 0) glowDot(ctx, 0, -44 * s, 4.5 * s, '#ffffff');

  // Fuselage: tapered body with a cream belly and a red cheatline.
  const body = ctx.createLinearGradient(0, -34 * s, 0, 42 * s);
  body.addColorStop(0, '#fdf6e3'); body.addColorStop(0.55, '#f2e3c1'); body.addColorStop(1, '#d9b98a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -58 * s);
  ctx.bezierCurveTo(24 * s, -52 * s, 30 * s, -18 * s, 27 * s, 18 * s);
  ctx.bezierCurveTo(24 * s, 40 * s, 12 * s, 52 * s, 0, 54 * s);
  ctx.bezierCurveTo(-12 * s, 52 * s, -24 * s, 40 * s, -27 * s, 18 * s);
  ctx.bezierCurveTo(-30 * s, -18 * s, -24 * s, -52 * s, 0, -58 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.35)'; ctx.lineWidth = 2 * s; ctx.stroke();
  ctx.fillStyle = '#c73e54';
  ctx.beginPath();
  ctx.moveTo(-28 * s, 6 * s); ctx.quadraticCurveTo(0, 16 * s, 28 * s, 6 * s);
  ctx.lineTo(27 * s, 18 * s); ctx.quadraticCurveTo(0, 28 * s, -27 * s, 18 * s);
  ctx.closePath(); ctx.fill();

  // Canopy glass with the pilot's helmet inside, lit by the sky.
  const glass = ctx.createLinearGradient(0, -46 * s, 0, -8 * s);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(1, '#3d7ea6');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -27 * s, 17 * s, 21 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(0, -24 * s, 8.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#274156';
  ctx.beginPath(); ctx.ellipse(0, -27 * s, 8.5 * s, 4.6 * s, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-6 * s, -36 * s, 5 * s, 9 * s, -0.4, 0, Math.PI * 2); ctx.fill();

  // Cargo door and mail sacks visible behind the wing.
  ctx.fillStyle = '#8c2f42';
  roundRect(ctx, -14 * s, 26 * s, 28 * s, 17 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 ${10 * s}px system-ui, sans-serif`;
  ctx.fillText(plane.cargoAboard > 0 ? `MAIL ×${plane.cargoAboard}` : 'EMPTY', 0, 38 * s);

  // Prop disc at the nose: blur circle, two blade ghosts, spinner cone.
  const propR = 44 * s;
  const disc = ctx.createRadialGradient(0, -56 * s, 4 * s, 0, -56 * s, propR);
  disc.addColorStop(0, 'rgba(40,40,50,0.05)');
  disc.addColorStop(0.8, 'rgba(40,40,50,0.16)');
  disc.addColorStop(1, 'rgba(40,40,50,0.34)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.ellipse(0, -56 * s, propR, propR * 0.30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,40,0.55)'; ctx.lineWidth = 5 * s;
  const bladeAngle = clock * (14 + plane.throttle * 46);
  for (const off of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(0, -56 * s);
    ctx.lineTo(Math.cos(bladeAngle + off) * propR, -56 * s + Math.sin(bladeAngle + off) * propR * 0.30);
    ctx.stroke();
  }
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.ellipse(0, -56 * s, 8 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();

  // Exhaust shimmer and damage smoke tell the engine's story.
  if (plane.hull < 55) {
    ctx.fillStyle = 'rgba(60,60,66,0.4)';
    for (let i = 0; i < 5; i++) {
      const t = (clock * 1.4 + i / 5) % 1;
      ctx.beginPath();
      ctx.arc((Math.sin(i * 7) * 10) * s, (54 + t * 66) * s, (7 + t * 17) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPlaneShadow(ctx, width, height, plane) {
  const altitudeFade = Math.max(0, 1 - plane.y / 1600);
  if (altitudeFade <= 0.02) return;
  ctx.save();
  ctx.translate(width / 2 + plane.bank * 60, height * 0.90);
  ctx.rotate(plane.bank * 0.4);
  ctx.fillStyle = `rgba(6,30,44,${0.30 * altitudeFade})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 118, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -4, 24, 27, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawCockpitFrame(ctx, width, height, plane, clock) {
  // Glareshield, pillars and a gunsight ring: the instruments live in hud.js.
  // The glareshield sits low so on final the runway, its threshold and the
  // approach lights stay in the glass above the nose.
  ctx.fillStyle = '#1d2733';
  ctx.beginPath();
  ctx.moveTo(0, height); ctx.lineTo(0, height * 0.86);
  ctx.quadraticCurveTo(width * 0.5, height * 0.755, width, height * 0.86);
  ctx.lineTo(width, height); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#141c26';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(width * 0.062, 0); ctx.lineTo(width * 0.125, height * 0.87); ctx.lineTo(0, height * 0.90);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width, 0); ctx.lineTo(width * 0.938, 0); ctx.lineTo(width * 0.875, height * 0.87); ctx.lineTo(width, height * 0.90);
  ctx.closePath(); ctx.fill();
  // Nose cowling hump centred under the gunsight, spinner at its tip.
  ctx.fillStyle = '#27333f';
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.845, width * 0.075, height * 0.055, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.ellipse(width / 2, height * 0.795, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(width / 2, height * 0.44, 44, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width / 2 - 66, height * 0.44); ctx.lineTo(width / 2 - 20, height * 0.44);
  ctx.moveTo(width / 2 + 20, height * 0.44); ctx.lineTo(width / 2 + 66, height * 0.44);
  ctx.moveTo(width / 2, height * 0.44 - 66); ctx.lineTo(width / 2, height * 0.44 - 20);
  ctx.stroke();
  // Prop arc flicker across the windscreen at full throttle.
  ctx.strokeStyle = `rgba(30,30,40,${0.10 + plane.throttle * 0.16})`;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(width / 2, height * 0.66, height * 0.34, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  if (Math.floor(clock * 1.6) % 2 === 0) glowDot(ctx, width / 2, height * 0.80, 5, '#ff5252');
}

export function drawFallingCrate(ctx, x, y, scale, clock) {
  const s = clampCrate(scale * 1.5);
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(clock * 3) * 0.24);
  ctx.fillStyle = '#b07d4f';
  ctx.fillRect(-13 * s, -10 * s, 26 * s, 20 * s);
  ctx.strokeStyle = '#7a5327'; ctx.lineWidth = 2 * s;
  ctx.strokeRect(-13 * s, -10 * s, 26 * s, 20 * s);
  ctx.beginPath();
  ctx.moveTo(-13 * s, -10 * s); ctx.lineTo(13 * s, 10 * s);
  ctx.moveTo(13 * s, -10 * s); ctx.lineTo(-13 * s, 10 * s);
  ctx.stroke();
  // Little parachute canopy above the crate.
  ctx.fillStyle = '#ef476f';
  ctx.beginPath(); ctx.arc(0, -26 * s, 19 * s, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.moveTo(-19 * s, -26 * s); ctx.lineTo(-10 * s, -10 * s);
  ctx.moveTo(19 * s, -26 * s); ctx.lineTo(10 * s, -10 * s);
  ctx.stroke();
  ctx.restore();
}

function clampCrate(v) { return Math.max(0.35, Math.min(2.1, v)); }

function wingShape(ctx, s, x1, y1, x2, y2, x3, y3, x4, y4) {
  ctx.beginPath();
  ctx.moveTo(x1 * s, y1 * s); ctx.lineTo(x2 * s, y2 * s);
  ctx.lineTo(x3 * s, y3 * s); ctx.lineTo(x4 * s, y4 * s);
  ctx.closePath(); ctx.fill();
}

function glowDot(ctx, x, y, r, colour) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  g.addColorStop(0, colour); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
