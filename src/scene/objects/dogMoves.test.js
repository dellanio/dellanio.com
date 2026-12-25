// node --test src/scene/objects/dogMoves.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, call, cycle, rest, show } from './dogMoves.js'

const FRAME = 1 / 60
// where the skull points, in degrees, as the bones of caramelo.js add up
const skull = (dog) => {
  let at
  show((lift, turn, nod, open, sway, tilt) => { at = [-0.39 * lift + nod, turn, -0.11 * lift - turn * 0.14 + tilt, 0.88 * lift].map((a) => a * 180 / Math.PI) }, dog)
  return at
}
// the largest step between two frames, over `seconds` from `t`, calling him at each of `calls`
function jolt(t, seconds, calls = []) {
  const dog = { ...rest(), t: (t + cycle) % cycle }
  let last = skull(dog), worst = 0
  for (let i = 0; i * FRAME < seconds; i++) {
    if (calls.some((at) => Math.round(at / FRAME) === i)) call(dog)
    advance(dog, FRAME)
    const now = skull(dog)
    worst = Math.max(worst, ...now.map((a, k) => Math.abs(a - last[k])))
    last = now
  }
  return worst
}

test('left alone, his head never jumps, all the way round', () => {
  assert.ok(jolt(0, cycle * 2) < 1.2, `${jolt(0, cycle * 2)}`)
})

test('called at any moment, he moves his head gradually', () => {
  for (let t = 0; t < cycle; t += 0.7) {
    const once = jolt(t, 7, [0.5]), again = jolt(t, 9, [0.5, 0.8, 2.6, 4.1])
    assert.ok(once < 1.2, `at ${t.toFixed(1)} s: ${once}`)
    assert.ok(again < 1.2, `at ${t.toFixed(1)} s, called again and again: ${again}`)
  }
})

test('called, he does look: head up and tilted within two seconds, and then he goes back', () => {
  for (const t of [8, 30, 60]) {
    const dog = { ...rest(), t }, high = () => skull(dog)[3]
    call(dog)
    for (let i = 0; i < 60 * 3; i++) advance(dog, FRAME)
    assert.ok(high() > 36, `at ${t} s: ${high()}`)
  }
  const dog = { ...rest(), t: 8 }, before = skull(dog)[3]
  call(dog)
  for (let i = 0; i < 60 * 2; i++) advance(dog, FRAME)
  assert.ok(skull(dog)[3] > before + 8 && skull(dog)[2] > 3)
  for (let i = 0; i < 60 * 6; i++) advance(dog, FRAME)
  assert.ok(Math.abs(skull(dog)[3] - before) < 0.5)
})

test('a slow computer sees the same', () => {
  const dog = { ...rest(), t: 8 }
  let last = skull(dog)
  call(dog)
  for (let i = 0; i < 40; i++) {
    advance(dog, 0.1)
    const now = skull(dog)
    assert.ok(Math.abs(now[3] - last[3]) < 3, `${now[3] - last[3]}`)
    last = now
  }
})
