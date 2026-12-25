// How the visitor moves: along one line on the river's side of the street, and
// across the river to get there. Plain numbers, tested without a page.
//
// x runs north, z towards the river; the façades stand at z = 0.
export const LINE = { from: -53, to: 56, start: 4, z: 19, eye: 1.65 } // from house 1 to house 11, clear of the lamp posts
export const SCHOOL = { from: 212, to: 326, start: 288, z: 40, eye: 1.7 } // on the square before the palace and the Ginásio Pernambucano, 300 m further north (bake/north.py)
export const SPEED = 3.2 // metres a second

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

// North (1) or south (-1)? `turn` is how far one has turned to the right from
// facing the houses. 'side': the screen's right (1) or left (-1). 'ahead': on
// (1) or back (-1), as one looks along the street.
export function heading(kind, sign, turn) {
  const facing = Math.cos(turn) > -0.2 ? 1 : -1, along = Math.sin(turn)
  return sign * (kind === 'ahead' && Math.abs(along) > 0.35 ? Math.sign(along) : facing)
}

// One frame of walking. `push` is -1, 0 or 1; `roll` the metres the wheel still
// owes. `end` says at which end of the line one stands.
export function stride({ x, v, roll }, push, dt, line = LINE) {
  dt = Math.min(dt, 0.1)
  v += (push * SPEED - v) * (1 - Math.exp(-dt * 6))
  const part = roll * (1 - Math.exp(-dt * 6))
  const to = clamp(x + v * dt + part, line.from, line.to)
  const end = to === line.to ? 1 : to === line.from ? -1 : 0
  return end && (v * end > 0 || part * end > 0) ? { x: to, v: 0, roll: 0, end } : { x: to, v, roll: roll - part, end }
}

// One frame of being taken to `goal`: brisk, but slowing down in time.
export function approach(x, goal, dt) {
  dt = Math.min(dt, 0.1)
  const far = goal - x, step = Math.max(-14 * dt, Math.min(14 * dt, far * (1 - Math.exp(-dt * 2.4))))
  return Math.abs(far) < 0.02 ? goal : x + step
}

// Over the river, `t` from 0 to 1. A place is where one stands, how wide one
// sees (`slope`, the tangent of half the view's height) and where one looks.
// The houses grow evenly: the view opens only on the last metres, and the horizon
// keeps its place on the screen meanwhile.
export function crossing(t, from, to) {
  const e = t * t * t * (t * (t * 6 - 15) + 10), mix = (k) => from[k] + (to[k] - from[k]) * e
  const z = mix('z'), size = (p) => 1 / (p.z * p.slope)
  const turn = ((to.yaw - from.yaw) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI
  const slope = 1 / (z * size(from) ** (1 - e) * size(to) ** e), horizon = (p) => Math.tan(p.pitch) / p.slope
  return {
    x: mix('x'), y: mix('y') + 2.2 * Math.sin(Math.PI * e), z, slope, yaw: from.yaw + turn * e,
    pitch: Math.atan((horizon(from) + (horizon(to) - horizon(from)) * e) * slope),
  }
}
