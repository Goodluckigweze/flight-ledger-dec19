// missions.js — four kinds of goal, one ledger: rings threaded, cargo dropped,
// beacons reached, landings judged, all against a rival ace's par and the tank.
// The title is priced here, not just painted: every ring threaded deducts
// fuel from the tank on the spot (see RING_FUEL_COST), so the points a ring
// pays are bought with the reserve the landing needs.

export function freshSortieState(sortie) {
  return {
    sortie, clock: 0, score: 0,
    ringsThreaded: 0, cargoDelivered: 0, beaconReached: false,
    ledger: [], finished: false, verdict: null,
    message: sortie.title, messageUntil: 6,
  };
}

export function objectiveLine(state, world) {
  const s = state.sortie;
  const strip = world.strips[s.stripId];
  if (s.kind === 'ring-run') {
    return state.ringsThreaded >= s.ringsNeeded
      ? `Rings done — now land at ${strip.name} before the tank does`
      : `Thread ${s.ringsNeeded - state.ringsThreaded} more rings · centre +260 / −9% fuel`;
  }
  if (s.kind === 'cargo-drop') {
    return state.cargoDelivered >= s.cargoNeeded
      ? `Cargo away — bring her home to ${strip.name}`
      : `Drop ${s.cargoNeeded - state.cargoDelivered} cargo over the ${strip.name} fields (SPACE)`;
  }
  if (s.kind === 'storm-rescue') {
    return state.beaconReached
      ? `Beacon reached — escape the cell and land at ${strip.name}`
      : `Fly into the storm cell and reach the rescue beacon`;
  }
  return `Land at ${strip.name}: under 95 kt, sink under 620 fpm, wings level`;
}

// The price of a ring, in percent of the tank, deducted the moment the
// flight path crosses the disc: a plain thread costs 6%, a tight ring or a
// dead-centre thread (the full-power correction through the middle) costs
// 9% and pays the higher score. Threading is never free.
export const RING_FUEL_COST = { normal: 6, centre: 9 };
export const RING_POINTS = { normal: 170, centre: 260 };

export function checkRingThreading(state, world, plane, previous) {
  // A ring counts when the flight path crosses its disc, not when near it.
  for (const ring of world.rings) {
    if (ring.threaded || ring.stripId !== state.sortie.stripId) continue;
    const before = signedDistanceToRing(ring, previous);
    const after = signedDistanceToRing(ring, plane);
    if (before === 0 || Math.sign(before) === Math.sign(after)) continue;
    const t = Math.abs(before) / (Math.abs(before) + Math.abs(after));
    const cx = previous.x + (plane.x - previous.x) * t;
    const cy = previous.y + (plane.y - previous.y) * t;
    const cz = previous.z + (plane.z - previous.z) * t;
    const offCentre = Math.hypot(cx - ring.x, cy - ring.y, cz - ring.z);
    if (offCentre < ring.radius) {
      ring.threaded = true;
      state.ringsThreaded++;
      const tight = ring.radius < 62;
      const centred = offCentre < ring.radius * 0.35;
      const premium = tight || centred;
      const points = premium ? RING_POINTS.centre : RING_POINTS.normal;
      const fuelCost = premium ? RING_FUEL_COST.centre : RING_FUEL_COST.normal;
      plane.fuel = Math.max(0, plane.fuel - fuelCost);
      state.score += points;
      const how = tight ? 'tight ring' : centred ? 'centre ring' : 'ring';
      logLedger(state,
        `Ring ${state.ringsThreaded} ${how} (+${points}) −${fuelCost}% fuel, tank ${plane.fuel.toFixed(0)}%`);
      flash(state, `+${points} · −${fuelCost}% FUEL — tank ${plane.fuel.toFixed(0)}%`);
      return ring;
    }
  }
  return null;
}

function signedDistanceToRing(ring, p) {
  // Rings face along their strip's runway heading arc: use the radial axis.
  const ax = ring.x, az = ring.z;
  const len = Math.hypot(ax, az) || 1;
  return ((p.x - ring.x) * ax + (p.z - ring.z) * az) / len;
}

export function dropCargo(state, plane) {
  if (plane.cargoAboard <= 0) { flash(state, 'CARGO BAY EMPTY'); return null; }
  plane.cargoAboard--;
  return {
    x: plane.x, z: plane.z, y: plane.y - 14,
    vx: Math.sin(plane.heading) * plane.speed * 1.2,
    vz: -Math.cos(plane.heading) * plane.speed * 1.2,
    vy: 0, landed: false, scored: false,
  };
}

export function stepCargoCrate(state, world, crate, dt) {
  if (crate.landed) return;
  crate.vy -= 320 * dt;
  crate.x += crate.vx * dt; crate.z += crate.vz * dt; crate.y += crate.vy * dt;
  crate.vx *= 0.985; crate.vz *= 0.985;
  if (crate.y <= 24) {
    crate.y = 24; crate.landed = true;
    for (const zone of world.cargoZones) {
      if (!zone.delivered && Math.hypot(crate.x - zone.x, crate.z - zone.z) < zone.radius) {
        zone.delivered = true;
        state.cargoDelivered++;
        state.score += 320;
        logLedger(state, `${zone.kind} delivered on the mark (+320)`);
        flash(state, `CARGO ON THE MARK +320 — ${zone.kind}`);
        crate.scored = true;
        return;
      }
    }
    flash(state, 'CARGO MISSED THE FIELD — lead the drop less');
    logLedger(state, 'Cargo splashed wide of the field (+0)');
  }
}

export function checkStormBeacon(state, world, plane) {
  if (state.sortie.kind !== 'storm-rescue' || state.beaconReached) return false;
  const beacon = rescueBeacon(world, state.sortie);
  if (Math.hypot(plane.x - beacon.x, plane.z - beacon.z) < 260 && plane.y < beacon.y + 260) {
    state.beaconReached = true;
    state.score += 520;
    logLedger(state, `Rescue beacon reached inside the cell (+520), hull ${plane.hull.toFixed(0)}%`);
    flash(state, 'BEACON REACHED +520 — now get out and land');
    return true;
  }
  return false;
}

export function rescueBeacon(world, sortie) {
  const strip = world.strips[sortie.stripId];
  let best = world.storms[0], bestD = Infinity;
  for (const storm of world.storms) {
    const d = Math.hypot(storm.x - strip.x, storm.z - strip.z);
    if (d < bestD) { bestD = d; best = storm; }
  }
  return { x: best.x, z: best.z, y: 380, storm: best };
}

export function weatherAt(world, plane, clock) {
  for (const storm of world.storms) {
    const d = Math.hypot(plane.x - storm.x, plane.z - storm.z);
    if (d < storm.radius && plane.y < storm.top) {
      const depth = 1 - d / storm.radius;
      return {
        inside: true, turbulence: depth * storm.strength,
        push: Math.sin(clock * 1.7 + storm.id) * 0.22 * depth,
        strength: storm.strength * depth, clock, storm,
      };
    }
  }
  return { inside: false, turbulence: 0, push: 0, strength: 0, clock };
}

export function finishSortie(state, world, plane, touchdown) {
  const s = state.sortie;
  const ace = world.aces[s.aceId];
  const fuelBonus = Math.round(Math.max(0, plane.fuel) * 6);
  // Touchdown damage is already off the hull when this is called.
  const hullBonus = Math.round(Math.max(0, plane.hull) * 3);
  const goalMet =
    (s.kind === 'ring-run' && state.ringsThreaded >= s.ringsNeeded) ||
    (s.kind === 'cargo-drop' && state.cargoDelivered >= s.cargoNeeded) ||
    (s.kind === 'storm-rescue' && state.beaconReached) ||
    (s.kind === 'precision-landing' && (touchdown.outcome === 'greased' || touchdown.outcome === 'firm'));
  const timeBonus = goalMet ? Math.max(0, Math.round((ace.parSeconds - state.clock) * 4)) : 0;
  const reward = goalMet ? s.reward : 0;
  state.score += fuelBonus + hullBonus + timeBonus + reward;
  // Every point in the headline gets its own ledger line, so the debrief
  // lines sum exactly to the score: rings/cargo/beacon lines above, then
  // touchdown, reserve, hull, time against the ace, and the sortie reward.
  logLedger(state, `${touchdown.text} (+0)`);
  logLedger(state, `Fuel reserve ${plane.fuel.toFixed(0)}% kept (+${fuelBonus})`);
  logLedger(state, `Hull ${plane.hull.toFixed(0)}% intact (+${hullBonus})`);
  if (timeBonus > 0) {
    logLedger(state, `Beat ${ace.name}'s par by ${Math.round(ace.parSeconds - state.clock)}s (+${timeBonus})`);
  } else {
    logLedger(state, `${ace.name}'s par ${ace.parSeconds}s not beaten (+0)`);
  }
  logLedger(state, goalMet ? `Sortie reward earned (+${reward})` : 'Sortie reward not earned (+0)');
  state.finished = true;
  state.verdict = {
    goalMet, ace, fuelBonus, hullBonus, timeBonus,
    headline: goalMet ? 'SORTIE COMPLETE — ledger in the black' : 'SORTIE SHORT — the ledger remembers',
  };
  return state.verdict;
}

export function logLedger(state, line) { state.ledger.push(line); }
export function flash(state, text) { state.message = text; state.messageUntil = state.clock + 3.4; }
