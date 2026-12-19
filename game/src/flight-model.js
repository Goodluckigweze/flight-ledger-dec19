// flight-model.js — throttle, bank, pitch, stall, fuel burn and landing judgement.
// The dilemma lives here: full throttle climbs and turns hard, and drinks the
// fuel the landing needs. Every ring threaded is paid for in the tank.

export function freshAircraft(sortie) {
  return {
    x: 0, z: 1400, y: 420,            // south of Ledger Cay, already flying
    heading: 0,                        // radians, 0 = north (-z)
    pitch: 0, bank: 0,                 // radians, smoothed toward pilot input
    speed: 118,                        // knots on the gauge
    throttle: 0.62,                    // 0..1 lever position
    verticalSpeed: 0,                  // feet per minute, derived
    fuel: sortie ? sortie.fuel : 80,   // percent of the ledger tank
    hull: 100,                         // percent, storms and hard landings bite
    cargoAboard: sortie && sortie.kind === 'cargo-drop' ? 3 : 1,
    stalled: false, onGround: false, crashed: false, landed: false,
    turbulence: 0, warnings: [],
  };
}

export function stepFlight(plane, input, dt, weather) {
  const warnings = [];
  if (plane.crashed || plane.landed) return warnings;

  // Throttle lever: W/S or Shift/Ctrl walk it, it never snaps.
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);

  // Bank answers at every speed; pitch authority fades as the wing stalls.
  const authority = clamp(plane.speed / 95, 0.35, 1.15);
  plane.bank = approach(plane.bank, input.roll * 0.92, dt * 3.2);
  plane.pitch = approach(plane.pitch, input.pitch * 0.42 * authority, dt * 2.6);

  // Turn rate comes from bank, disciplined by speed: fast and flat goes wide.
  const turnRate = Math.sin(plane.bank) * 0.62 * clamp(120 / Math.max(plane.speed, 40), 0.55, 1.5);
  plane.heading = wrapAngle(plane.heading + turnRate * dt);

  // Energy: throttle adds, climbing and hard bank spend, drag settles it.
  const thrust = plane.throttle * 46;
  const climbCost = Math.sin(plane.pitch) * 58;
  const bankCost = Math.abs(Math.sin(plane.bank)) * 13;
  const brakeCost = input.brake ? 34 : 0;
  plane.speed += (thrust - climbCost - bankCost - brakeCost - (plane.speed - 86) * 0.16) * dt;
  plane.speed = clamp(plane.speed, 0, 232);

  plane.stalled = plane.speed < 58 && !plane.onGround;
  if (plane.stalled) warnings.push('STALL — nose down, add throttle');

  const lift = clamp((plane.speed - 52) / 70, 0, 1.25);
  let climb = Math.sin(plane.pitch) * plane.speed * 1.9 * lift;
  if (plane.stalled) climb -= 210;
  if (plane.fuel <= 0) { climb -= 60; warnings.push('TANK DRY — glide to a strip'); }
  plane.verticalSpeed = climb * 9.5;
  plane.y += climb * dt * 0.62;

  // Storm cells shove the airframe and chew the hull if you insist.
  plane.turbulence = weather ? weather.turbulence : 0;
  if (weather && weather.inside) {
    plane.heading = wrapAngle(plane.heading + weather.push * dt);
    plane.y += Math.sin(weather.clock * 7.3) * 26 * dt;
    plane.hull = Math.max(0, plane.hull - weather.strength * dt * 2.4);
    warnings.push('STORM CELL — hull taking it');
  }

  const groundSpeed = plane.speed * 1.55;
  plane.x += Math.sin(plane.heading) * groundSpeed * dt;
  plane.z -= Math.cos(plane.heading) * groundSpeed * dt;

  // Fuel burn: the ledger's running cost, on top of the explicit per-ring
  // deduction in missions.js. Gentle cruise sips about 0.16%/s; full
  // throttle in a climb drinks roughly four times that, so chasing rings
  // hard is paid for twice — at the ring, and all the way there.
  const burn = (0.08 + plane.throttle * plane.throttle * 0.38 + Math.max(0, Math.sin(plane.pitch)) * 0.18) * dt;
  plane.fuel = Math.max(0, plane.fuel - burn);
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push('FUEL LOW — rings or runway, choose');
  if (plane.hull < 35) warnings.push('HULL CRITICAL');
  plane.warnings = warnings;
  return warnings;
}

export function judgeTouchdown(plane, strip, terrainY) {
  // Returns the landing verdict the debrief reads out, soft to wreck.
  const overStrip = strip && Math.hypot(plane.x - strip.x, plane.z - strip.z) < 430;
  const sink = -plane.verticalSpeed;
  if (!overStrip) return { outcome: 'ditched', text: 'Ditched in the sea — cargo wet, pilot swimming', damage: 55 };
  if (plane.speed > 138) return { outcome: 'overrun', text: `Overran ${strip.name} at ${Math.round(plane.speed)} kt — fence, then palms`, damage: 48 };
  if (sink > 1450) return { outcome: 'hard', text: `Slammed onto ${strip.name}, sink ${Math.round(sink)} fpm — gear folded`, damage: 42 };
  if (Math.abs(plane.bank) > 0.34) return { outcome: 'wingtip', text: `Wingtip strike at ${strip.name} — bank was still in`, damage: 30 };
  if (plane.speed < 72 && sink < 620) return { outcome: 'greased', text: `Greased onto ${strip.name} at ${Math.round(plane.speed)} kt — ledger perfect`, damage: 0 };
  if (sink < 950) return { outcome: 'firm', text: `Firm arrival at ${strip.name}, ${Math.round(plane.speed)} kt — chalk it up`, damage: 6 };
  return { outcome: 'bounced', text: `Bounced twice at ${strip.name} before she settled`, damage: 16 };
}

export function headingDegrees(plane) {
  const deg = ((plane.heading * 180) / Math.PI) % 360;
  return Math.round((deg + 360) % 360);
}

export function compassPoint(degrees) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(degrees / 45) % 8];
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function approach(v, target, step) {
  return v < target ? Math.min(v + step, target) : Math.max(v - step, target);
}
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
