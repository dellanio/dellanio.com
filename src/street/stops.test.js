// node --test src/street/stops.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { STOPS, aim, crystalAt } from './stops.js'
import { LINE, SCHOOL } from './walk.js'

const rua = JSON.parse(readFileSync(new URL('../../content/rua.json', import.meta.url)))

test('every story has a place on the line, in the same order, and its crystal is not in the way', () => {
  assert.deepEqual(STOPS.map((s) => s.id), rua.panels.map((p) => p.id))
  for (const s of STOPS) {
    assert.ok(s.x >= LINE.from && s.x <= LINE.to)
    const [x, y, z] = crystalAt(s)
    assert.ok(Math.hypot(x - s.x, z - LINE.z) > 4 && y > LINE.eye)
    if (!s.there) continue
    const { line, x: stand, crystal } = s.there
    assert.ok(line === SCHOOL && stand >= SCHOOL.from && stand <= SCHOOL.to)
    assert.ok(crystal[2] < SCHOOL.z - 10 && crystal[1] > SCHOOL.eye)
  }
  assert.deepEqual(STOPS.filter((s) => s.there).map((s) => s.id), ['assembleia', 'ginasio'])
})

test('every story is short, in both languages, and says where it comes from', () => {
  for (const p of rua.panels) {
    assert.ok(p.sources.length)
    for (const s of p.sources) assert.match(rua.sources[s].href, /^https:/)
    for (const lang of ['pt', 'en']) {
      assert.ok(p[lang].body.split(/\s+/).length <= 60, `${p.id} ${lang}`)
      for (const k of ['label', 'kicker', 'title']) assert.ok(p[lang][k])
    }
  }
})

test('the panel pushes the subject aside, or up on a phone', () => {
  const wide = aim(STOPS[1], 0.4, 1600, 900), phone = aim(STOPS[1], 0.8, 390, 844)
  assert.ok(wide.turn > 0 && wide.turn < 0.25)
  assert.equal(phone.turn, 0)
  assert.ok(phone.pitch < wide.pitch)
})
