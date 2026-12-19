// input.js — keyboard and mouse pilot controls: throttle lever, bank and pitch
// from arrows or mouse offset, cargo drop, brakes, camera, pause, restart.

export function createPilotInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  const input = { roll: 0, pitch: 0, throttleDelta: 0, brake: false };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!event.repeat) {
      if (key === ' ') hooks.onDropCargo();
      if (key === 'enter') hooks.onConfirm();
      if (key === 'r') hooks.onRestart();
      if (key === 'n') hooks.onNextSortie();
      if (key === 'c') hooks.onToggleView();
      if (key === 'm') hooks.onToggleSound();
      if (key === 'p') hooks.onTogglePause();
    }
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => hooks.onConfirm());
  canvas.addEventListener('pointerleave', () => { mouse.active = false; mouse.x = 0; mouse.y = 0; });

  function readPilotInput() {
    let roll = 0, pitch = 0;
    if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
    if (keys.has('arrowright') || keys.has('d')) roll += 1;
    if (keys.has('arrowup')) pitch += 1;      // pull back to climb, like a stick
    if (keys.has('arrowdown')) pitch -= 1;
    if (mouse.active && roll === 0 && pitch === 0) {
      roll = deadZone(mouse.x, 0.08) * 1.15;
      pitch = deadZone(-mouse.y, 0.10) * 0.95;
    }
    let throttleDelta = 0;
    if (keys.has('w') || keys.has('shift')) throttleDelta += 1;
    if (keys.has('s') || keys.has('control')) throttleDelta -= 1;
    input.roll = clampInput(roll);
    input.pitch = clampInput(pitch);
    input.throttleDelta = throttleDelta;
    input.brake = keys.has('b');
    return input;
  }

  return { readPilotInput, keys };
}

function deadZone(value, zone) {
  if (Math.abs(value) < zone) return 0;
  return value - Math.sign(value) * zone;
}

function clampInput(v) { return Math.max(-1, Math.min(1, v)); }

export const CONTROL_HELP = [
  'W / S — throttle lever up and down',
  '← → or A / D — bank into the turn',
  '↑ climb · ↓ descend (mouse steers too)',
  'SPACE — drop cargo · B — air brakes',
  'C — chase / cockpit view · M — sound',
  'ENTER — next sortie · R — refly · P — pause',
];
