// node --test src/street/walk.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { LINE, SCHOOL, SPEED, approach, crossing, heading, stride } from './walk.js'

const deg = (d) => d * Math.PI / 180
const FRAME = 1 / 60
const go = (walk, push, seconds, line) => { for (let t = 0; t < seconds; t += FRAME) walk = stride(walk, push, FRAME, line); return walk }
const still = (x) => ({ x, v: 0, roll: 0 })

test('right is the right of the screen, whichever way one looks', () => { // turn: clockwise from the houses
  for (const turn of [0, 40, -40, 90, -90]) assert.equal(heading('side', 1, deg(turn)), 1, `${turn}`)
  for (const turn of [180, 150, -150]) assert.equal(heading('side', 1, deg(turn)), -1, `${turn}`)
  assert.equal(heading('side', -1, deg(0)), -1)
  assert.equal(heading('side', 1, deg(360)), 1)
})

test('ahead is where one looks along the street; facing the houses it is to the right', () => {
  assert.equal(heading('ahead', 1, deg(70)), 1)
  assert.equal(heading('ahead', 1, deg(-70)), -1)
  assert.equal(heading('ahead', -1, deg(-70)), 1)
  assert.equal(heading('ahead', 1, 0), 1)
  assert.equal(heading('ahead', 1, deg(180)), -1)
})

test('walking has a speed, and letting go stops', () => {
  const walk = go(still(0), 1, 3)
  assert.ok(walk.x > SPEED * 2 && walk.x < SPEED * 3, `${walk.x}`)
  const stopped = go(walk, 0, 2)
  assert.ok(Math.abs(stopped.v) < 0.01 && stopped.x - walk.x < 1)
})

test('the line ends without a tremble, and tells so', () => {
  for (const [push, limit] of [[1, LINE.to], [-1, LINE.from]]) {
    const walk = go(still(LINE.start), push, 60)
    assert.equal(walk.x, limit)
    assert.equal(walk.end, push)
    assert.equal(stride(walk, push, FRAME).x, limit)
    assert.equal(go(walk, -push, 0.5).end, 0)
  }
})

test('the wheel moves by what it rolled, a long frame does not throw one far', () => {
  assert.ok(Math.abs(go({ x: 0, v: 0, roll: 2 }, 0, 3).x - 2) < 0.01)
  assert.ok(stride({ x: 0, v: SPEED, roll: 0 }, 1, 30).x <= SPEED * 0.1 + 1e-9)
})

test('being taken somewhere ends exactly there, without passing it', () => {
  let x = LINE.from, frames = 0
  for (; x !== LINE.to; frames++) {
    const next = approach(x, LINE.to, FRAME)
    assert.ok(next > x && next <= LINE.to)
    x = next
  }
  assert.ok(frames * FRAME < 14, `${frames * FRAME} s from end to end`)
  assert.ok(approach(0, 100, 30) <= 1.4 + 1e-9)
})

test('the river is crossed from one place to the other, without going back or getting wet', () => {
  const from = { x: -1, y: 1.9, z: 143.4, slope: 0.167, yaw: 0.1, pitch: 0.05 }, to = { x: 4, y: 1.65, z: 19, slope: 0.404, yaw: 0, pitch: 0.17 }
  const close = (a, b) => { for (const k of Object.keys(b)) assert.ok(Math.abs(a[k] - b[k]) < 1e-9, k) }
  close(crossing(0, from, to), from)
  close(crossing(1, from, to), to)
  let last = crossing(0, from, to)
  for (let t = 0.01; t <= 1; t += 0.01) {
    const at = crossing(t, from, to)
    assert.ok(at.z <= last.z && at.y >= 1.65 - 1e-9)
    assert.ok(Math.tan(at.pitch) / at.slope + at.y / at.z / at.slope < 0.95, `the foot of the houses is on the screen at ${t}`)
    assert.ok(1 / (at.z * at.slope) >= 1 / (last.z * last.slope) - 1e-9) // the houses only grow
    last = at
  }
})

test('coming back turns the short way round', () => {
  const at = crossing(0.5, { x: 0, y: 1.65, z: 19, slope: 0.4, yaw: deg(350), pitch: 0 }, { x: 0, y: 1.9, z: 143, slope: 0.17, yaw: 0, pitch: 0 })
  assert.ok(Math.abs(at.yaw - deg(355)) < 1e-6)
})

test('in front of the school one walks along a line of its own', () => {
  assert.ok(SCHOOL.from > LINE.to + 100 && SCHOOL.from < SCHOOL.start && SCHOOL.start < SCHOOL.to)
  assert.equal(go(still(SCHOOL.start), 1, 60, SCHOOL).x, SCHOOL.to)
  const back = go(still(SCHOOL.start), -1, 60, SCHOOL)
  assert.equal(back.x, SCHOOL.from)
  assert.equal(back.end, -1)
})
