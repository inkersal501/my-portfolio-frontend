const clamp = (value) => Math.min(1, Math.max(0, value));
export const smooth = (value) => { const x = clamp(value); return x * x * (3 - 2 * x); };

// When the camera flies to the next stop, given as positions of that section's top edge.
// Side by side, the flight spans most of the screen. Stacked on a phone, it starts once the
// last island has scrolled away and ends as the space for the next one comes into view.
export function flightWindow(height, stacked, copyHeight) {
  if (!stacked) return { start: height * 0.88, end: height * 0.14 };
  const start = Math.min(copyHeight + height * 0.32, height * 1.35);
  return { start, end: Math.min(height * 0.72, start - height * 0.4) };
}

// Which island the camera is at: 2 is the third island, 2.5 is halfway to the fourth.
export function journeyAt(tops, windows) {
  return tops.slice(1).reduce((total, top, i) => total + smooth((windows[i].start - top) / (windows[i].start - windows[i].end)), 0);
}

// Camera distance that makes an island of this radius fill its place in the layout.
export function distanceFor(radius, slotSize, screenHeight, fov) {
  const visible = 2 * Math.tan(fov * Math.PI / 360);
  return (radius * 2.35 * (screenHeight / Math.max(slotSize, 1))) / visible;
}

// Overshooting ease for things that pop into place.
export function popEase(value) {
  const x = clamp(value) - 1;
  return 1 + 2.4 * x ** 3 + 1.4 * x ** 2;
}
