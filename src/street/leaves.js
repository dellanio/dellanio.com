/*
 * The picture the crowns of the trees are cut from: sixteen sprigs of simple,
 * leathery leaves, like those of the oitis and mango trees of Recife. Eight are
 * seen from nearby and eight stand for more of the crown each, seen from afar.
 *
 * The recipe (leaves painted one over the other, each with its own tilt and
 * fold, and smaller copies of the picture that keep as much leaf as the large
 * one) is adapted from threejs-photoreal's procedural vegetation, which adapts
 * room-at-dawn. Painted here number by number instead of on a canvas, as some
 * browsers hand back a canvas with noise in it.
 *
 * MIT License. Copyright (c) 2026 cw.chang (github.com/ammosu/claude-threejs-photoreal)
 * Copyright (c) 2026 Leon Lin (github.com/Leonxlnx/room-at-dawn)
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
 * rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright
 * notice and this permission notice shall be included in all copies or substantial portions of the Software. THE
 * SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
 * WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
export const SIDE = 4 // sprigs along a side of the picture
export const NEARBY = 8 // the first ones: sprigs with leaves large enough to tell

export function random(seed) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
// half the width of a leaf along its length
const BLADE = Float32Array.from({ length: 257 }, (_, i) => Math.sin(Math.PI * Math.min(i / 256, 1) ** 0.82) ** 0.8 || 0)

// Colour with how much leaf there is in the fourth number, and relief: slopes in the first two, gloss in the third
// (how much of the roughness is left, as OFFICE_RELIEF expects).
export function paintLeaves(size = 1024, seed = 90417) {
  const rand = random(seed), between = (a, b) => a + (b - a) * rand(), bell = () => (rand() + rand() + rand() - 1.5) * 0.94
  const T = size / SIDE, colour = new Uint8Array(size * size * 4), relief = new Uint8Array(size * size * 4)
  for (let i = 0; i < relief.length; i += 4) { relief[i] = relief[i + 1] = 128; relief[i + 2] = relief[i + 3] = 255 }
  let left = 0, foot = 0 // corner of the sprig being painted

  // Everything in shares of the sprig's square. `over` is how high in the heap it lies, from 0 to 1.
  function leaf(x, y, turn, long, wide, over) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)], L = long * T, W = wide * T, x0 = x * T, y0 = y * T
    const reach = Math.max(L, W) + 3
    const age = rand(), young = age < 0.07, old = age > 0.94
    const lit = (0.5 + 0.5 * over) * between(0.86, 1.12) * (young ? 1.25 : old ? 0.85 : 1), warm = young ? 1.2 : between(0.88, 1.1)
    const paint = [62 * lit * warm, 86 * lit, 36 * lit * (young ? 0.9 : 1)]
    const fold = between(0.12, 0.45) * (rand() < 0.5 ? -1 : 1), tip = bell() * 0.5, tilt = [bell() * 0.55, bell() * 0.55], bow = bell() * 0.35
    const gloss = young ? 0.95 : between(0.55, 1)
    for (let py = Math.max(0, Math.floor(y0 - reach)); py < Math.min(T, y0 + reach); py++) {
      for (let px = Math.max(0, Math.floor(x0 - reach)); px < Math.min(T, x0 + reach); px++) {
        const dx = px + 0.5 - x0, dy = py + 0.5 - y0, u = (dx * c + dy * s) / L
        if (u < -0.15 || u > 1.15 || Math.abs(dy * c - dx * s) > W * 1.4 + 3) continue
        const t = clamp(u), v = (dy * c - dx * s) / W - bow * 4 * t * (1 - t)
        const half = BLADE[(t * 256) | 0]
        const edge = Math.min((half - Math.abs(v)) * W, (0.5 - Math.abs(u - 0.5)) * L + 0.5) // pixels to the margin
        const at = ((foot + py) * size + left + px) * 4
        if (edge < -0.5) { // its shade on what lies underneath
          if (edge > -3 && colour[at + 3]) { const k = 1 - 0.34 * (1 + edge / 3); colour[at] *= k; colour[at + 1] *= k; colour[at + 2] *= k }
          continue
        }
        const a = clamp(edge + 0.5), side = Math.sign(v || 1), rib = Math.exp(-((v * W) ** 2) / (0.35 + W * 0.05))
        const vein = 0.05 * Math.sin((t - Math.abs(v) * 0.35) * 44)
        const k = 1 + side * Math.sign(fold) * 0.13 - 0.16 * (1 - Math.min(1, Math.abs(v) * 2.5)) + vein * clamp(L / 40) + 0.3 * rib
        const under = colour[at + 3] / 255, all = a + under * (1 - a)
        for (let i = 0; i < 3; i++) colour[at + i] = clamp((paint[i] * k * a + colour[at + i] * under * (1 - a)) / all, 0, 255)
        colour[at + 3] = Math.round(all * 255)
        if (a < 0.5) continue
        const along = tilt[0] + tip * t, across = tilt[1] + side * Math.abs(fold), sx = along * c - across * s, sy = along * s + across * c
        const l = 1 / Math.hypot(sx, sy, 1)
        relief[at] = (0.5 - 0.5 * sx * l) * 255
        relief[at + 1] = (0.5 - 0.5 * sy * l) * 255
        relief[at + 2] = gloss * 255
      }
    }
  }

  function twig(points, thick) {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i], steps = Math.ceil(Math.hypot(bx - ax, by - ay) * T * 2)
      for (let j = 0; j <= steps; j++) {
        const x = (ax + ((bx - ax) * j) / steps) * T, y = (ay + ((by - ay) * j) / steps) * T, r = Math.max(thick * T, 0.6)
        for (let py = Math.floor(y - r); py <= y + r; py++) for (let px = Math.floor(x - r); px <= x + r; px++) {
          if (px < 1 || py < 1 || px >= T - 1 || py >= T - 1 || Math.hypot(px + 0.5 - x, py + 0.5 - y) > r) continue
          const at = ((foot + py) * size + left + px) * 4
          colour[at] = 58; colour[at + 1] = 50; colour[at + 2] = 38; colour[at + 3] = 255
        }
      }
    }
  }

  // Twigs that part from the middle, leaves on both sides of each and one at its end.
  function sprig(twigs, each, long) {
    const heap = []
    for (let i = 0; i < twigs; i++) {
      let turn = ((i + between(-0.3, 0.3)) / twigs) * 2 * Math.PI, x = 0.5 + 0.03 * bell(), y = 0.5 + 0.03 * bell()
      const reach = between(0.25, 0.4), points = [[x, y]], bend = bell() * 0.5
      for (let j = 0; j < each; j++) {
        turn += bend / each
        x += (Math.cos(turn) * reach) / each
        y += (Math.sin(turn) * reach) / each
        points.push([x, y])
        const size = long * between(0.8, 1.15) * (1 - 0.25 * (j / each))
        heap.push([x, y, turn + (j % 2 ? 1 : -1) * between(0.5, 1.2), size, rand() * 0.7 + 0.3 * (j / each)])
      }
      heap.push([x, y, turn + bell() * 0.3, long * 0.85, 0.6 + 0.4 * rand()])
      twig(points, 0.004)
    }
    heap.sort((a, b) => a[4] - b[4])
    for (const [x, y, turn, l, over] of heap) {
      const [ex, ey] = [x + Math.cos(turn) * l, y + Math.sin(turn) * l]
      if (Math.min(ex, ey, x, y) < 0.03 || Math.max(ex, ey, x, y) > 0.97) continue // or the next sprig would show at the edge
      leaf(x, y, turn, l, l * between(0.17, 0.23), over)
    }
  }

  for (let i = 0; i < SIDE * SIDE; i++) {
    left = (i % SIDE) * T
    foot = Math.floor(i / SIDE) * T
    if (i < NEARBY) sprig(9 + (i % 3), 8, 0.15)
    else sprig(17 + (i % 3) * 2, 13, 0.085)
  }
  return { size, colour: shrink(colour, size), relief }
}

// The colours of the leaves spread into the gaps between them, then ever smaller copies, each sprig with as many
// pixels past the cut (half) as in the large one: left alone, crowns get thinner with distance until they are gone.
function shrink(top, size) {
  const T = size / SIDE, share = []
  for (let i = 0; i < SIDE * SIDE; i++) {
    const x0 = (i % SIDE) * T, y0 = Math.floor(i / SIDE) * T, sum = [0, 0, 0]
    let full = 0
    for (let y = y0; y < y0 + T; y++) for (let x = x0; x < x0 + T; x++) {
      const o = (y * size + x) * 4
      if (top[o + 3] >= 128) { full++; sum[0] += top[o]; sum[1] += top[o + 1]; sum[2] += top[o + 2] }
    }
    for (let k = 0; k < 3; k++) sum[k] /= Math.max(full, 1)
    for (let y = y0; y < y0 + T; y++) for (let x = x0; x < x0 + T; x++) {
      const o = (y * size + x) * 4
      if (!top[o + 3]) { top[o] = sum[0]; top[o + 1] = sum[1]; top[o + 2] = sum[2] }
    }
    share.push(full / (T * T))
  }
  const mips = [{ data: top, width: size, height: size }]
  for (let from = top, n = size; n > 1; n >>= 1) {
    const m = n >> 1, to = new Uint8Array(m * m * 4), t = m / SIDE
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
      const o = (y * m + x) * 4, a = (2 * y * n + 2 * x) * 4, b = a + 4, c = a + n * 4, d = c + 4
      const all = from[a + 3] + from[b + 3] + from[c + 3] + from[d + 3]
      for (let k = 0; k < 3; k++) {
        to[o + k] = all ? (from[a + k] * from[a + 3] + from[b + k] * from[b + 3] + from[c + k] * from[c + 3] + from[d + k] * from[d + 3]) / all
          : (from[a + k] + from[b + k] + from[c + k] + from[d + k]) / 4
      }
      to[o + 3] = all / 4
    }
    const shown = new Uint8Array(to)
    for (let i = 0; t >= 1 && i < SIDE * SIDE; i++) {
      const first = (Math.floor(i / SIDE) * t * m + (i % SIDE) * t) * 4 + 3, count = new Uint32Array(256)
      for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) count[to[first + (y * m + x) * 4]]++
      let cut = 255
      for (let past = count[255], want = share[i] * t * t; cut > 1 && past < want; past += count[cut]) cut--
      for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) { const o = first + (y * m + x) * 4; shown[o] = Math.min(255, (to[o] * 128) / cut) }
    }
    mips.push({ data: shown, width: m, height: m })
    from = to
  }
  return mips
}
