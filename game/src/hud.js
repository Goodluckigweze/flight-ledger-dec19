// hud.js — instruments lit and flown: artificial horizon, altitude and speed
// tapes, compass ribbon, throttle quadrant, fuel and hull ledgers, minimap,
// mission card, rival ace par, and the debrief that closes every sortie.

import { clamp, compassPoint, headingDegrees } from './flight-model.js';
import { objectiveLine } from './missions.js';
import { roundRect } from './render-plane.js';
import { WORLD_COUNTS } from './world-data.js';

const INK = '#f7f3e8';
const PANEL = 'rgba(10,24,38,0.78)';
const GOLD = '#ffd166';

export function drawHud(ctx, width, height, game) {
  const { plane, state, world } = game;
  drawTitleStrip(ctx, width, game);
  drawCompassRibbon(ctx, width, plane);
  drawInstrumentCluster(ctx, 18, 108, plane);
  drawMissionCard(ctx, width - 330, 108, 312, game);
  drawLedgerBars(ctx, width, height, plane);
  drawMinimap(ctx, width - 186, height - 196, 168, game);
  if (dilemmaActive(game)) drawDilemmaCallouts(ctx, width, height);
  else if (!state.finished) drawObjectiveBanner(ctx, width, height, game);
  if (plane.warnings.length) drawWarningStack(ctx, width, plane, game.clock);
  if (state.finished) drawDebriefLedger(ctx, width, height, game);
  else if (game.mode === 'ready') drawReadyOverlay(ctx, width, height, game);
  if (game.paused) banner(ctx, width, height * 0.42, 'PAUSED — P to fly on', 30);
}

function drawTitleStrip(ctx, width, game) {
  ctx.fillStyle = 'rgba(8,20,32,0.88)';
  ctx.fillRect(0, 0, width, 58);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 58, width, 3);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('TAILWIND LEDGER', 18, 30);
  ctx.font = '700 15.5px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('every ring you thread burns the fuel you need to land', 18, 51);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(
    `${WORLD_COUNTS.sorties} sorties · ${WORLD_COUNTS.strips} strips · ${WORLD_COUNTS.rings} rings · ` +
    `${WORLD_COUNTS.cargoZones} cargo drops · ${WORLD_COUNTS.storms} storm cells · ${WORLD_COUNTS.aces} rival aces`,
    width - 18, 30);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8e8';
  const s = game.state.sortie;
  ctx.fillText(`SCORE ${game.state.score}   ·   ${s.phase.toUpperCase()}   ·   ${formatClock(game.state.clock)}`, width - 18, 51);
}

function drawCompassRibbon(ctx, width, plane) {
  const deg = headingDegrees(plane);
  const cx = width / 2, y = 76, w = 380;
  ctx.fillStyle = PANEL;
  roundRect(ctx, cx - w / 2, y - 15, w, 34, 8); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - w / 2 + 4, y - 15, w - 8, 34); ctx.clip();
  ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (let d = -45; d <= 45; d += 15) {
    const heading = ((deg + d) % 360 + 360) % 360;
    const x = cx + d * 3.1;
    const label = heading % 45 === 0 ? compassPoint(heading) : String(heading).padStart(3, '0');
    ctx.fillStyle = heading % 45 === 0 ? GOLD : '#cfe6ef';
    ctx.fillText(label, x, y + 8);
    ctx.fillRect(x - 1, y + 11, 2, 6);
  }
  ctx.restore();
  ctx.fillStyle = '#ff5252';
  ctx.beginPath();
  ctx.moveTo(cx - 8, y - 16); ctx.lineTo(cx + 8, y - 16); ctx.lineTo(cx, y - 5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(deg).padStart(3, '0')}° ${compassPoint(deg)}`, cx, y + 38);
}

function drawInstrumentCluster(ctx, x, y, plane) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, 238, 252, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, 238, 252, 14); ctx.stroke();

  // Artificial horizon: sky and ground roll with bank, pitch ladder slides.
  const hx = x + 76, hy = y + 82, hr = 58;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-plane.bank);
  const pitchShift = plane.pitch * 130;
  ctx.fillStyle = '#3d8bc2'; ctx.fillRect(-hr, -hr + pitchShift, hr * 2, hr - pitchShift + hr);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-hr, pitchShift, hr * 2, hr * 2);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-hr, pitchShift - 2, hr * 2, 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
  for (const rung of [-30, -15, 15, 30]) {
    const ry = pitchShift + rung * 1.5;
    ctx.beginPath(); ctx.moveTo(-24, ry); ctx.lineTo(24, ry); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#0c1622'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - 40, hy); ctx.lineTo(hx - 14, hy); ctx.lineTo(hx, hy + 9);
  ctx.lineTo(hx + 14, hy); ctx.lineTo(hx + 40, hy);
  ctx.stroke();

  // Altitude and speed tapes beside the horizon.
  tapeGauge(ctx, x + 152, y + 24, 70, 116, 'ALT ft', Math.round(plane.y * 3.1), 0, 3200, '#7dffb0');
  tapeGauge(ctx, x + 152, y + 152, 70, 88, 'SPD kt', Math.round(plane.speed), 0, 232, '#ffd166');

  ctx.textAlign = 'left';
  ctx.fillStyle = INK; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`V/S ${plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(plane.verticalSpeed)} fpm`, x + 18, y + 172);
  ctx.fillText(`BANK ${Math.round((plane.bank * 180) / Math.PI)}°`, x + 18, y + 198);
  ctx.fillStyle = plane.stalled || plane.crashed ? '#ff5252' : plane.landed ? '#7dffb0' : '#9fd8e8';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(
    plane.landed ? 'LANDED' : plane.crashed ? 'DOWN'
      : plane.stalled ? 'STALL' : plane.fuel <= 0 ? 'GLIDING' : 'FLYING',
    x + 18, y + 226);
}

function tapeGauge(ctx, x, y, w, h, label, value, lo, hi, colour) {
  ctx.fillStyle = 'rgba(6,16,26,0.9)';
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  const frac = clamp((value - lo) / (hi - lo), 0, 1);
  ctx.fillStyle = colour;
  ctx.fillRect(x + 8, y + h - 26 - frac * (h - 52), 12, frac * (h - 52));
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) {
    const ty = y + h - 26 - (i / 4) * (h - 52);
    ctx.beginPath(); ctx.moveTo(x + 24, ty); ctx.lineTo(x + 34, ty); ctx.stroke();
  }
  ctx.fillStyle = INK; ctx.textAlign = 'left';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(label, x + 8, y + 16);
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillStyle = colour;
  ctx.fillText(String(value), x + 26, y + h - 6);
}

function drawMissionCard(ctx, x, y, w, game) {
  const { state, world, plane } = game;
  const s = state.sortie;
  const ace = world.aces[s.aceId];
  const strip = world.strips[s.stripId];
  const dist = Math.round(Math.hypot(plane.x - strip.x, plane.z - strip.z) / 82) / 10;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, 196, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 196, 14); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(s.kind.replace('-', ' ').toUpperCase() + ` · ${strip.name}`, x + 16, y + 28);
  ctx.fillStyle = INK; ctx.font = '700 16.5px system-ui, sans-serif';
  wrapText(ctx, objectiveLine(state, world), x + 16, y + 54, w - 32, 21, 2);
  ctx.font = '800 17px system-ui, sans-serif';
  // Only this sortie's own goal on the card: no Rings 0/0 on a landing,
  // no Cargo 0/0 on a ring run.
  const goal =
    s.kind === 'ring-run' ? `Rings ${state.ringsThreaded}/${s.ringsNeeded}`
      : s.kind === 'cargo-drop' ? `Cargo ${state.cargoDelivered}/${s.cargoNeeded}`
        : s.kind === 'storm-rescue' ? (state.beaconReached ? 'Beacon reached' : 'Beacon ahead')
          : 'Final approach';
  const rows = [
    [goal, `Strip ${dist} nm`],
    [`Clock ${formatClock(state.clock)}`, `View: ${game.view.toUpperCase()}`],
  ];
  rows.forEach((row, i) => {
    ctx.fillStyle = '#cfe6ef';
    ctx.fillText(row[0], x + 16, y + 112 + i * 26);
    ctx.fillText(row[1], x + 168, y + 112 + i * 26);
  });
  ctx.fillStyle = ace.colour;
  ctx.font = '800 15.5px system-ui, sans-serif';
  ctx.fillText(`Rival ${ace.name} (${ace.callsign}) par ${formatClock(ace.parSeconds)}`, x + 16, y + 176);
}

function drawLedgerBars(ctx, width, height, plane) {
  const x = 18, y = height - 118, w = 548;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, 100, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 100, 14); ctx.stroke();
  ledgerBar(ctx, x + 16, y + 16, w - 300, 'THROTTLE', plane.throttle * 100, '#ffd166');
  // Amber under a third of a tank: the reserve the next ring would spend.
  const fuelColour = plane.fuel < 18 ? '#ff5252' : plane.fuel < 34 ? '#ffb703' : '#7dffb0';
  ledgerBar(ctx, x + 16, y + 48, w - 300, 'FUEL', plane.fuel, fuelColour);
  ledgerBar(ctx, x + 16, y + 78, w - 300, 'HULL', plane.hull, plane.hull < 35 ? '#ff5252' : '#4cc9f0');
  ctx.fillStyle = INK; ctx.textAlign = 'left';
  ctx.font = '800 13.5px system-ui, sans-serif';
  ctx.fillText('W/S throttle · arrows bank/pitch', x + 288, y + 30);
  ctx.fillText('SPACE drop · B brake · C view', x + 288, y + 54);
  ctx.fillText('R restart · M sound · P pause', x + 288, y + 78);
}

function ledgerBar(ctx, x, y, w, label, percent, colour) {
  ctx.fillStyle = INK; ctx.textAlign = 'left';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText(label, x, y + 5);
  const bx = x + 92, bw = w - 92;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, bx, y - 9, bw, 17, 6); ctx.fill();
  ctx.fillStyle = colour;
  const filled = clamp(percent, 0, 100) / 100 * bw;
  if (filled > 4) { roundRect(ctx, bx, y - 9, filled, 17, 6); ctx.fill(); }
  ctx.fillStyle = '#0c1622'; ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText(`${Math.round(percent)}%`, bx + 8, y + 4);
}

function drawMinimap(ctx, x, y, size, game) {
  const { world, plane, state } = game;
  ctx.fillStyle = 'rgba(8,32,48,0.82)';
  roundRect(ctx, x, y, size, size, 14); ctx.fill();
  const scale = size / 21000;
  const px = (wx) => x + size / 2 + wx * scale;
  const pz = (wz) => y + size / 2 + wz * scale;
  // Everything on the chart is clipped to the chart box: no ring trail,
  // storm blob or plane marker ever spills onto the scene outside it.
  ctx.save();
  roundRect(ctx, x, y, size, size, 14); ctx.clip();
  for (const storm of world.storms) {
    ctx.fillStyle = 'rgba(120,130,180,0.55)';
    ctx.beginPath(); ctx.arc(px(storm.x), pz(storm.z), storm.radius * scale, 0, Math.PI * 2); ctx.fill();
  }
  for (const strip of world.strips) {
    ctx.fillStyle = strip.id === state.sortie.stripId ? GOLD : '#8fd0a0';
    ctx.beginPath(); ctx.arc(px(strip.x), pz(strip.z), strip.id === state.sortie.stripId ? 6 : 4, 0, Math.PI * 2); ctx.fill();
  }
  if (state.sortie.kind === 'ring-run' && !state.finished) {
    for (const ring of world.rings) {
      if (ring.stripId !== state.sortie.stripId || ring.threaded) continue;
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), 3.4, 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (state.sortie.kind === 'cargo-drop' && !state.finished) {
    for (const zone of world.cargoZones) {
      if (zone.stripId !== state.sortie.stripId || zone.delivered) continue;
      ctx.strokeStyle = '#ff8fa3'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px(zone.x), pz(zone.z), 3.4, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(px(plane.x), pz(plane.z));
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(6, 8); ctx.lineTo(0, 4); ctx.lineTo(-6, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, size, size, 14); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('CHART · gold = goal strip', x + 10, y + 18);
}

// The priced choice, shown whenever a ring run still has rings to thread
// and the tank is down to the reserve those rings would spend: thread the
// centre for +260 and pay 9% of the tank, or divert and land on what is left.
function dilemmaActive(game) {
  const { plane, state } = game;
  return game.mode === 'flying' && !state.finished
    && state.sortie.kind === 'ring-run'
    && state.ringsThreaded < state.sortie.ringsNeeded
    && plane.fuel <= 30;
}

function drawDilemmaCallouts(ctx, width, height) {
  const cx = width / 2, y = height * 0.465, w = 240, h = 92;
  const callout = (x, border, line1, line2, colour2) => {
    ctx.fillStyle = 'rgba(8,20,32,0.90)';
    roundRect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = border; ctx.lineWidth = 3;
    roundRect(ctx, x, y, w, h, 14); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = INK; ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText(line1, x + w / 2, y + 40);
    ctx.fillStyle = colour2; ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText(line2, x + w / 2, y + 76);
  };
  callout(cx - 410, GOLD, 'THREAD +260', '−9% TANK', '#ffb703');
  callout(cx + 170, '#7dffb0', 'DIVERT + LAND', 'KEEP RESERVE', '#7dffb0');
}

function drawObjectiveBanner(ctx, width, height, game) {
  const { state } = game;
  if (state.finished) return;
  if (game.clock > state.messageUntil && game.mode === 'flying') return;
  const text = state.message;
  ctx.font = '900 24px system-ui, sans-serif';
  const w = Math.min(width - 80, ctx.measureText(text).width + 56);
  // Top centre under the compass, never over the plane, the falling crate,
  // the drop field or the approach lights at the bottom of the frame.
  const x = (width - w) / 2, y = 128;
  ctx.fillStyle = 'rgba(8,20,32,0.86)';
  roundRect(ctx, x, y, w, 46, 12); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 46, 12); ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = 'center';
  ctx.fillText(text, width / 2, y + 31);
}

function drawWarningStack(ctx, width, plane, clock) {
  if (Math.floor(clock * 2.4) % 2 === 1 && plane.warnings.length === 1) return;
  ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  plane.warnings.forEach((warning, i) => {
    const w = ctx.measureText(warning).width + 40;
    const x = (width - w) / 2, y = 186 + i * 38;
    ctx.fillStyle = 'rgba(120,14,20,0.88)';
    roundRect(ctx, x, y, w, 32, 8); ctx.fill();
    ctx.fillStyle = '#ffe3e3';
    ctx.fillText(warning, width / 2, y + 22);
  });
}

function drawReadyOverlay(ctx, width, height, game) {
  // Start card floats over the live flight, never instead of it.
  const w = 560, h = 176, x = (width - w) / 2, y = height * 0.30;
  ctx.fillStyle = 'rgba(8,20,32,0.84)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('ISLAND MAIL, ONE TANK', width / 2, y + 44);
  ctx.fillStyle = INK; ctx.font = '700 18px system-ui, sans-serif';
  wrapText(ctx, game.state.sortie.title, x + 30, y + 76, w - 60, 23, 2);
  ctx.font = '800 19px system-ui, sans-serif'; ctx.fillStyle = '#7dffb0';
  ctx.fillText('Press ENTER or click to take the sortie', width / 2, y + 132);
  ctx.font = '700 15px system-ui, sans-serif'; ctx.fillStyle = '#cfe6ef';
  ctx.fillText('Mouse steers too · N next sortie · land slow, wings level', width / 2, y + 156);
}

function drawDebriefLedger(ctx, width, height, game) {
  const { state } = game;
  const w = 640, x = (width - w) / 2;
  // Every ledger line is shown, never a slice: the lines are the audit
  // trail and they sum exactly to the headline score.
  const lines = state.ledger;
  const lineH = lines.length > 10 ? 22 : 25;
  const h = 140 + lines.length * lineH;
  const y = Math.max(116, height * 0.46 - h / 2);
  ctx.fillStyle = 'rgba(8,20,32,0.92)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = state.verdict.goalMet ? '#7dffb0' : '#ff8fa3'; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = state.verdict.goalMet ? '#7dffb0' : '#ff8fa3';
  ctx.font = '900 29px system-ui, sans-serif';
  ctx.fillText(state.verdict.headline, width / 2, y + 44);
  ctx.fillStyle = GOLD; ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`LEDGER SCORE ${state.score} · time ${formatClock(state.clock)}`, width / 2, y + 80);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK; ctx.font = `700 ${lines.length > 10 ? 15.5 : 17}px system-ui, sans-serif`;
  lines.forEach((line, i) => ctx.fillText('· ' + line, x + 34, y + 114 + i * lineH));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8e8'; ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('ENTER flies the next sortie · R reflys this one', width / 2, y + h - 18);
}

function banner(ctx, width, y, text, size) {
  ctx.font = `900 ${size}px system-ui, sans-serif`; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 56;
  ctx.fillStyle = 'rgba(8,20,32,0.88)';
  roundRect(ctx, (width - w) / 2, y - 34, w, 52, 12); ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillText(text, width / 2, y);
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '', drawn = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + drawn * lineHeight);
      drawn++; line = word;
      if (drawn >= maxLines) return;
    } else line = trial;
  }
  if (line && drawn < maxLines) ctx.fillText(line, x, y + drawn * lineHeight);
}
