// node --test src/street/leaves.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { SIDE, paintLeaves } from './leaves.js'

const picture = paintLeaves(512)
const sprigs = Array.from({ length: SIDE * SIDE }, (_, i) => i)
const spots = (m, i) => {
  const t = m / SIDE, all = []
  for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) all.push([x, y, ((Math.floor(i / SIDE) * t + y) * m + (i % SIDE) * t + x) * 4])
  return all
}
const leafy = ({ data, width }, i) => { const s = spots(width, i); return s.filter(([, , o]) => data[o + 3] >= 128).length / s.length }

test('every sprig has leaves and gaps', () => {
  for (const i of sprigs) { const share = leafy(picture.colour[0], i); assert.ok(share > 0.25 && share < 0.8, `sprig ${i}: ${share}`) }
})

test('no sprig reaches the edge of its square', () => {
  const { data, width } = picture.colour[0], last = width / SIDE - 1
  for (const i of sprigs) for (const [x, y, o] of spots(width, i)) if (x === 0 || y === 0 || x === last || y === last) assert.equal(data[o + 3], 0)
})

test('the smaller copies are as leafy as the large one', () => {
  for (const mip of picture.colour.filter((m) => m.width >= 64)) {
    for (const i of sprigs) assert.ok(Math.abs(leafy(mip, i) - leafy(picture.colour[0], i)) < 0.09, `${mip.width}, sprig ${i}`)
  }
  assert.equal(picture.colour.at(-1).width, 1)
})

test('the same picture every time', () => {
  assert.deepEqual(paintLeaves(256).colour[0].data, paintLeaves(256).colour[0].data)
})
