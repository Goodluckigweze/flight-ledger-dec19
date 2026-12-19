// main.js — Tailwind Ledger game loop: sortie lifecycle, flight stepping,
// objective checks, touchdown judgement, scene drawing and screenshot staging.

import { buildArchipelago, nearestStrip, terrainHeightAt } from './world-data.js';
import { freshAircraft, stepFlight, judgeTouchdown } from './flight-model.js';
import {
  freshSortieState, checkRingThreading, dropCargo, stepCargoCrate,
  checkStormBeacon, rescueBeacon, weatherAt, finishSortie, flash,
} from './missions.js';
import {
  makeCamera, project, drawSkyAndSea, drawIsland, drawTargetRing,
  drawStormCell, drawCargoZone, drawRescueBeacon,
} from './render-scene.js';
import { drawMailPlane, drawFallingCrate } from './render-plane.js';
import { drawHud } from './hud.js';
import { createPilotInput } from './input.js';
import { createFlightAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1912);
const world = buildArchipelago(seed);
const audio = createFlightAudio();

const game = {
  world, clock: 0, mode: 'ready', paused: false, view: 'chase',
  sortieIndex: 0, plane: null, state: null, crates: [], lastWarningAt: 0,
};

function startSortie(index) {
  game.sortieIndex = ((index % world.sorties.length) + world.sorties.length) % world.sorties.length;
  const sortie = world.sorties[game.sortieIndex];
  for (const ring of world.rings) ring.threaded = false;
  for (const zone of world.cargoZones) zone.delivered = false;
  game.plane = freshAircraft(sortie);
  game.state = freshSortieState(sortie);
  game.crates = [];
  game.mode = 'ready';
  game.paused = false;
}

const pilot = createPilotInput(canvas, {
  onDropCargo() {
    if (game.mode !== 'flying' || game.state.finished) return;
    const crate = dropCargo(game.state, game.plane);
    if (crate) { game.crates.push(crate); audio.cargoDrop(); }
  },
  onConfirm() {
    audio.unlock();
    if (game.state.finished) { startSortie(game.sortieIndex + 1); return; }
    if (game.mode === 'ready') { game.mode = 'flying'; flash(game.state, game.state.sortie.title); }
  },
  onRestart() { startSortie(game.sortieIndex); game.mode = 'flying'; },
  onNextSortie() { startSortie(game.sortieIndex + 1); },
  onToggleView() { game.view = game.view === 'chase' ? 'cockpit' : 'chase'; },
  onToggleSound() { flash(game.state, audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON'); },
  onTogglePause() { game.paused = !game.paused; },
});

function stepGame(dt) {
  const plane = game.plane, state = game.state;
  if (game.paused) return;
  game.clock += dt;
  for (const storm of world.storms) storm.x += storm.drift * dt;
  if (game.mode === 'ready') {
    // The archipelago is alive behind the start card: gentle autopilot circle.
    plane.heading += dt * 0.05;
    plane.bank = Math.sin(game.clock * 0.4) * 0.22;
    plane.x += Math.sin(plane.heading) * 120 * dt;
    plane.z -= Math.cos(plane.heading) * 120 * dt;
    plane.y = 430 + Math.sin(game.clock * 0.6) * 26;
    return;
  }
  if (state.finished) return;
  state.clock += dt;
  const previous = { x: plane.x, y: plane.y, z: plane.z };
  const weather = weatherAt(world, plane, game.clock);
  stepFlight(plane, pilot.readPilotInput(), dt, weather);
  audio.updateEngine(plane.throttle, plane.speed, plane.turbulence);

  const ring = checkRingThreading(state, world, plane, previous);
  if (ring) audio.ringChime(ring.radius < 62);
  if (checkStormBeacon(state, world, plane)) audio.beaconPing();
  for (const crate of game.crates) {
    const wasLanded = crate.landed;
    stepCargoCrate(state, world, crate, dt);
    if (!wasLanded && crate.landed) audio.cargoLanded(crate.scored);
  }
  if (plane.warnings.length && game.clock - game.lastWarningAt > 1.6) {
    audio.warningBeep(); game.lastWarningAt = game.clock;
  }
  if (plane.hull <= 0 && !plane.crashed) {
    plane.crashed = true;
    finishSortie(state, world, plane, { outcome: 'broke-up', text: 'Airframe gave up inside the storm cell', damage: 100 });
    audio.touchdownThud(true);
    return;
  }
  const terrainY = terrainHeightAt(world, plane.x, plane.z) + 30;
  if (plane.y <= terrainY && plane.verticalSpeed < 60) {
    plane.y = terrainY;
    const near = nearestStrip(world, plane.x, plane.z);
    const touchdown = judgeTouchdown(plane, near.distance < 900 ? near.strip : null, terrainY);
    plane.hull = Math.max(0, plane.hull - touchdown.damage);
    plane.landed = touchdown.damage < 40;
    plane.crashed = !plane.landed;
    finishSortie(state, world, plane, touchdown);
    audio.touchdownThud(touchdown.damage > 20);
  }
}

function drawScene() {
  const width = canvas.width, height = canvas.height;
  const plane = game.plane, state = game.state;
  const camera = makeCamera(plane, game.clock, game.view);
  drawSkyAndSea(ctx, width, height, camera, state.sortie.phase, plane);

  // Everything with a depth, painted far to near so islands occlude correctly.
  // Mission furniture belongs to its own sortie only: rings on a ring run,
  // DROP fields on a cargo drop, the beacon in a storm rescue, and none of
  // it on a precision landing or under the debrief once finished.
  const kind = state.sortie.kind;
  const live = !state.finished;
  const drawables = [];
  // The dilemma callouts own the middle band; island names yield to them.
  const dilemma = live && kind === 'ring-run' && plane.fuel <= 30
    && state.ringsThreaded < state.sortie.ringsNeeded;
  for (const strip of world.strips) {
    drawables.push({ depth: Math.hypot(strip.x - camera.x, strip.z - camera.z), draw: () =>
      drawIsland(ctx, width, height, camera, strip, state.sortie.phase,
        strip.id === state.sortie.stripId, game.clock, !dilemma) });
  }
  if (live && kind !== 'precision-landing') {
    for (const storm of world.storms) {
      drawables.push({ depth: Math.hypot(storm.x - camera.x, storm.z - camera.z), draw: () =>
        drawStormCell(ctx, width, height, camera, storm, game.clock) });
    }
  }
  if (live && kind === 'ring-run') {
    // The next ring is the nearest unthreaded one, whichever way the arc
    // is being flown, so inbound the rings recede toward the strip.
    let nextRing = null, nextDist = Infinity;
    for (const ring of world.rings) {
      if (ring.stripId !== state.sortie.stripId || ring.threaded) continue;
      const d = Math.hypot(ring.x - plane.x, ring.z - plane.z);
      if (d < nextDist) { nextDist = d; nextRing = ring; }
    }
    for (const ring of world.rings) {
      if (ring.stripId !== state.sortie.stripId) continue;
      drawables.push({ depth: Math.hypot(ring.x - camera.x, ring.z - camera.z), draw: () =>
        drawTargetRing(ctx, width, height, camera, ring, ring === nextRing, game.clock) });
    }
  }
  if (live && kind === 'cargo-drop') {
    let activeZone = null, activeDist = Infinity;
    for (const zone of world.cargoZones) {
      if (zone.stripId !== state.sortie.stripId || zone.delivered) continue;
      const d = Math.hypot(zone.x - plane.x, zone.z - plane.z);
      if (d < activeDist) { activeDist = d; activeZone = zone; }
    }
    for (const zone of world.cargoZones) {
      if (zone.stripId !== state.sortie.stripId) continue;
      drawables.push({ depth: Math.hypot(zone.x - camera.x, zone.z - camera.z), draw: () =>
        drawCargoZone(ctx, width, height, camera, zone, game.clock, zone === activeZone) });
    }
  }
  if (live && state.sortie.kind === 'storm-rescue' && !state.beaconReached) {
    const beacon = rescueBeacon(world, state.sortie);
    drawables.push({ depth: Math.hypot(beacon.x - camera.x, beacon.z - camera.z), draw: () =>
      drawRescueBeacon(ctx, width, height, camera, beacon, game.clock) });
  }
  drawables.sort((a, b) => b.depth - a.depth);
  for (const item of drawables) item.draw();

  for (const crate of game.crates) {
    const p = project(camera, width, height, crate.x, crate.y, crate.z);
    if (p) drawFallingCrate(ctx, p.x, p.y, p.scale, game.clock);
  }
  drawMailPlane(ctx, width, height, plane, game.clock, game.view);
  if (plane.turbulence > 0.25) drawRainStreaks(width, height);
  drawHud(ctx, width, height, game);
}

function drawRainStreaks(width, height) {
  ctx.strokeStyle = 'rgba(210,230,255,0.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const x = ((i * 173 + Math.floor(game.clock * 620)) % width);
    const y = ((i * 291 + Math.floor(game.clock * 900)) % height);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26); ctx.stroke();
  }
}

function resizeCanvas() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * Math.min(ratio, 1.5));
  canvas.height = Math.floor(window.innerHeight * Math.min(ratio, 1.5));
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
startSortie(0);

// Screenshot staging: ?shot=cover|cargo|landing|debrief places the plane in a
// real played state of the same simulation, plausible numbers included.
function stageShot(name) {
  const sortieFor = { cover: 8, cargo: 1, landing: 3, debrief: 0 };
  startSortie(sortieFor[name] ?? 0);
  game.mode = 'flying';
  const plane = game.plane, state = game.state;
  const strip = world.strips[state.sortie.stripId];
  if (name === 'cover') {
    // Inbound leg, nose entering the sixth ring with the last ring and the
    // strip receding in the same sightline, tank at 24%: thread the centre
    // for +260 and pay 9% of the tank, or divert and land on the reserve.
    const rings = world.rings.filter((r) => r.stripId === strip.id);
    const ring = rings[1];
    const inbound = Math.atan2(rings[0].x - ring.x, -(rings[0].z - ring.z));
    const dirX = Math.sin(inbound), dirZ = -Math.cos(inbound);
    const rightX = Math.cos(inbound), rightZ = Math.sin(inbound);
    plane.x = ring.x - dirX * 500 + rightX * 50;
    plane.z = ring.z - dirZ * 500 + rightZ * 50;
    plane.y = ring.y - 10;
    plane.heading = Math.atan2(ring.x - plane.x, -(ring.z - plane.z));
    plane.bank = 0.20; plane.pitch = 0.08; plane.verticalSpeed = 248;
    plane.speed = 138; plane.throttle = 0.82;
    plane.fuel = 24; plane.hull = 92; state.ringsThreaded = 5; state.score = 1030;
    state.clock = 214; state.message = 'RING 6 AHEAD — centre +260, −9% fuel';
    for (let k = 2; k <= 6; k++) rings[k].threaded = true;
  } else if (name === 'cargo') {
    // Crate away to starboard, falling clear of the plane toward the active
    // DROP field, storm cell off the port bow, descending to the drop.
    const zones = world.cargoZones.filter((z) => z.stripId === strip.id);
    const zone = zones[0];
    plane.heading = Math.atan2(strip.x - zone.x, -(strip.z - zone.z));
    const dirX = Math.sin(plane.heading), dirZ = -Math.cos(plane.heading);
    const rightX = Math.cos(plane.heading), rightZ = Math.sin(plane.heading);
    plane.x = zone.x - dirX * 1800 - rightX * 700;
    plane.z = zone.z - dirZ * 1800 - rightZ * 700;
    plane.y = 430;
    plane.bank = 0.26; plane.pitch = -0.10; plane.verticalSpeed = -142;
    plane.speed = 104; plane.throttle = 0.52;
    plane.fuel = 58; plane.hull = 84; plane.cargoAboard = 1;
    zones[1].delivered = true;
    state.cargoDelivered = 1; state.score = 320; state.clock = 121;
    state.message = 'CARGO AWAY — lead the field';
    game.crates.push({
      x: plane.x + dirX * 900 + rightX * 380,
      z: plane.z + dirZ * 900 + rightZ * 380,
      y: plane.y - 40, vx: dirX * 90, vz: dirZ * 90, vy: -90,
      landed: false, scored: false,
    });
    const storm = world.storms[0];
    storm.x = plane.x + dirX * 3400 - rightX * 700;
    storm.z = plane.z + dirZ * 3400 - rightZ * 700;
  } else if (name === 'landing') {
    // Cockpit view on short final: runway centred in the glass with its
    // approach lights, 0.9 nm out, 300 ft, 88 kt, sink 540, wings level.
    game.view = 'cockpit';
    const head = (strip.runwayHeading * Math.PI) / 180;
    plane.x = strip.x - Math.sin(head) * 740;
    plane.z = strip.z + Math.cos(head) * 740;
    plane.y = 97; plane.heading = head; plane.bank = 0; plane.pitch = -0.07;
    plane.speed = 88; plane.throttle = 0.34; plane.fuel = 21; plane.hull = 88;
    plane.verticalSpeed = -540;
    state.score = 0; state.clock = 168;
    state.message = 'FINAL — 88 kt, sink 540, wings level';
  } else if (name === 'debrief') {
    // Parked on the strip, ledger closed: every line below sums to the
    // headline — rings 1030, reserve 114, hull 282, par 36, reward 120.
    plane.x = strip.x; plane.z = strip.z; plane.y = 0;
    plane.heading = (strip.runwayHeading * Math.PI) / 180;
    plane.bank = 0; plane.pitch = 0; plane.verticalSpeed = 0;
    plane.speed = 0; plane.throttle = 0; plane.fuel = 19; plane.hull = 94;
    plane.landed = true; state.ringsThreaded = 5; state.clock = 141; state.score = 1030;
    state.ledger = [
      'Ring 1 ring (+170) −6% fuel, tank 66%',
      'Ring 2 ring (+170) −6% fuel, tank 58%',
      'Ring 3 centre ring (+260) −9% fuel, tank 47%',
      'Ring 4 ring (+170) −6% fuel, tank 38%',
      'Ring 5 centre ring (+260) −9% fuel, tank 26%',
    ];
    finishSortie(state, world, plane, { outcome: 'greased', text: `Greased onto ${strip.name} at 71 kt — ledger perfect`, damage: 0 });
  }
  state.messageUntil = 9999;
  game.clock = 12.4;
}
const shot = params.get('shot');
if (shot) stageShot(shot);

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!shot) stepGame(dt); else game.clock += dt;
  drawScene();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Playtest hook: lets a headless driver read the verified flight state.
window.__tailwindLedger = {
  game, world,
  startSortie, stageShot,
  summary() {
    const p = game.plane, s = game.state;
    return {
      mode: game.mode, view: game.view, finished: s.finished, score: s.score,
      speed: Math.round(p.speed), altitudeFt: Math.round(p.y * 3.1),
      verticalSpeed: Math.round(p.verticalSpeed), bankDeg: Math.round(p.bank * 180 / Math.PI),
      fuel: Math.round(p.fuel), hull: Math.round(p.hull), landed: p.landed,
      rings: s.ringsThreaded, cargo: s.cargoDelivered, ledger: [...s.ledger],
      message: s.message,
      counts: {
        sorties: world.sorties.length, strips: world.strips.length,
        rings: world.rings.length, cargoZones: world.cargoZones.length,
        storms: world.storms.length, aces: world.aces.length,
      },
    };
  },
};
