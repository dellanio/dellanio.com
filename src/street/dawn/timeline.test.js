// node --test src/street/dawn/timeline.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, stage, SHORTEST } from './timeline.js'

const FRAME = 1 / 60
const run = (target, seconds, shown = 0) => {
  for (let t = 0; t < seconds; t += FRAME) shown = advance(shown, typeof target === 'function' ? target(t) : target, FRAME)
  return shown
}

test('everything arriving at once still takes its time', () => {
  assert.ok(run(1, SHORTEST - 0.1) < 1)
  assert.equal(run(1, SHORTEST * 2), 1)
})

test('it stops where the network stops, and does not count on', () => {
  assert.ok(Math.abs(run(0.4, 60) - 0.4) < 1e-9)
})

test('it never undoes what was drawn', () => {
  assert.equal(advance(0.7, 0.2, 1), 0.7)
  assert.equal(advance(0.7, -5, 1), 0.7)
})

test('a long pause between two frames does not make it jump past what arrived', () => {
  assert.ok(advance(0.1, 0.5, 30) <= 0.5)
  assert.equal(advance(0.9, 7, 30), 1)
})

test('at the end all is drawn and in daylight; at the start nothing is', () => {
  for (const count of [1, 12]) {
    const end = stage(1, count), start = stage(0, count)
    assert.deepEqual([...end.lines, end.dawn], Array(count + 1).fill(1))
    assert.deepEqual([...start.lines, start.dawn], Array(count + 1).fill(0))
  }
})

test('the houses start one after another', () => {
  for (let s = 0; s <= 1; s += 0.01) stage(s, 12).lines.forEach((line, i, all) => assert.ok(!i || line <= all[i - 1]))
})

test('with everything here at once, the last paint has time to dry before the end', () => {
  let shown = 0, since = 0
  while ((shown = advance(shown, 1, FRAME)) < 1) if (stage(shown, 12).lines.every((l) => l === 1)) since += FRAME
  assert.ok(since > 0.7, `${since} s`) // the transition of .dawn-paint, in dawn.css
})
