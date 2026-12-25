// How far the drawing has come, from how much of the street has arrived.
// Everything here is plain numbers, so that it can be tested without a page.

export const SHORTEST = 2.8 // seconds from the first stroke to full daylight, however fast the network

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t) }

// What is shown follows what has arrived: never ahead of it, never back, and
// never faster than the eye can follow.
export function advance(shown, target, dt) {
  const gap = clamp01(target) - shown
  if (gap <= 0) return shown
  const step = Math.min(Math.max(gap * 2.2, 0.06) * dt, dt / SHORTEST, gap)
  return shown + step
}

const DRAWN = 0.22 // share of the whole that one house takes to draw
const LAST = 0.42 // when the last house starts

// For `count` houses, in the order they are drawn: how much of each one's
// strokes is there, and how far the day has broken.
export function stage(shown, count) {
  const lines = []
  for (let i = 0; i < count; i++) lines.push(clamp01((shown - (count > 1 ? LAST * i / (count - 1) : 0)) / DRAWN))
  return { lines, dawn: smooth(0.55, 1, shown) }
}
