// Tilt steering. The phone acts as a steering wheel in any grip: flat, upright, portrait or sideways.
const RADIANS = Math.PI / 180;
const DEAD_ZONE = 2.5;
// Degrees of tilt needed for full steering lock. Kept well under the angle that auto-rotates the screen.
export const TILT_RANGE = { soft: 32, normal: 24, sharp: 16 };

// Degrees that the right edge of the screen sits below the left edge.
// Working from gravity avoids the jump that raw gamma values make when a phone is held upright.
export function leanFrom(beta, gamma, screenAngle = 0) {
  const x = -Math.cos(beta * RADIANS) * Math.sin(gamma * RADIANS);
  const y = Math.sin(beta * RADIANS);
  const turn = screenAngle * RADIANS;
  const across = x * Math.cos(turn) - y * Math.sin(turn);
  return Math.asin(Math.min(1, Math.max(-1, -across))) / RADIANS;
}

// Turns a lean into steering from -1 (left) to 1 (right), with finer control near the centre.
export function steerFrom(lean, neutral = 0, range = TILT_RANGE.normal) {
  const offset = lean - neutral;
  const amount = Math.min(1, Math.max(0, (Math.abs(offset) - DEAD_ZONE) / (range - DEAD_ZONE)));
  return amount === 0 ? 0 : Math.sign(offset) * amount ** 1.25;
}

const screenAngle = () => window.screen?.orientation?.angle ?? window.orientation ?? 0;
// iPhones, and newer versions of Chrome, ask before sharing motion data.
const asksPermission = () => typeof window.DeviceOrientationEvent?.requestPermission === 'function';

export function createTiltSensor() {
  let lean = null;
  let neutral = null;
  let settle;
  let run = 0;

  const read = (event) => {
    if (event.beta === null || event.gamma === null) return;
    lean = leanFrom(event.beta, event.gamma, screenAngle());
    // Start from however the phone is being held, unless it is already tilted a lot.
    if (neutral === null) neutral = Math.abs(lean) < 12 ? lean : 0;
    settle?.('on');
  };
  const recenter = () => { neutral = null; };
  const stop = () => {
    run += 1;
    window.removeEventListener('deviceorientation', read);
    window.removeEventListener('orientationchange', recenter);
    lean = null;
    neutral = null;
    settle?.('off');
  };

  return {
    stop,
    // Resolves to 'on', 'denied', 'unsupported', or 'off' if it was stopped while starting.
    async start() {
      stop();
      const current = run;
      if (!window.DeviceOrientationEvent) return 'unsupported';
      if (asksPermission()) {
        try { if (await window.DeviceOrientationEvent.requestPermission() !== 'granted') return 'denied'; } catch { return 'denied'; }
        if (current !== run) return 'off';
      }
      return new Promise((resolve) => {
        const timer = window.setTimeout(() => { settle?.('unsupported'); stop(); }, 2000);
        settle = (result) => { window.clearTimeout(timer); settle = undefined; resolve(result); };
        window.addEventListener('deviceorientation', read);
        window.addEventListener('orientationchange', recenter);
      });
    },
    center() { if (lean !== null) neutral = lean; },
    steer(sensitivity) { return lean === null ? 0 : steerFrom(lean, neutral ?? 0, TILT_RANGE[sensitivity]); },
  };
}
