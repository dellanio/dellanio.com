// node --test src/street/trees.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { DETAIL, growTrees, treeShade } from './trees.js'

const sun = [0.6, 0.22, 0.77], list = [[-70, 6, -10, 5], [-82, 5.2, -8, 4.6]], eye = [-50, 1.65, 19]
const grown = (more) => growTrees(list, { seed: 3, kind: 'close', sun, eye, ...more })
const at = (g, i) => g.place.slice(i * 16 + 12, i * 16 + 15)

test('leaves stay on their trees, off the ground, and are as many as asked', () => {
  for (const kind of ['close', 'far']) {
    const g = grown({ kind }), most = DETAIL[kind].sprigs * list.length
    assert.ok(g.count <= most && g.count > most * 0.98, `${g.count} of ${most}`)
    for (let i = 0; i < g.count; i++) {
      const [x, y, z] = at(g, i)
      assert.ok(y > 0.5 && y < 13, `height ${y}`)
      assert.ok(list.some(([a, , c, r]) => Math.hypot(x - a, z - c) < r + DETAIL[kind].puff), `${x} ${z}`)
    }
  }
})

test('every number can be drawn', () => {
  const g = grown()
  for (const name of ['place', 'tint', 'leaf', 'crown']) assert.ok(g[name].every(Number.isFinite), name)
  for (const name of ['position', 'normal', 'color']) assert.ok(g.bark[name].every(Number.isFinite), name)
  assert.ok(g.bark.index.every((i) => i < g.bark.position.length / 3))
})

test('the side towards the sun is brighter than the one away from it', () => {
  const g = grown({}), sides = [[], []]
  for (let i = 0; i < g.count; i++) { const [x, , z] = at(g, i), [a, , c] = x > -76 ? list[0] : list[1]; sides[(x - a) * sun[0] + (z - c) * sun[2] > 0 ? 0 : 1].push(g.leaf[i * 4 + 3]) }
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length
  assert.ok(mean(sides[0]) > mean(sides[1]) * 1.6, `${mean(sides[0])} ${mean(sides[1])}`)
})

test('a tree grown apart is shaded by the others all the same', () => {
  const sunlit = (g) => { let s = 0; for (let i = 0; i < g.count; i++) s += g.leaf[i * 4 + 3]; return s / g.count }
  const one = [list[1]], ahead = [list[1][0] + sun[0] * 9, 6, list[1][2] + sun[2] * 9, 5], alone = growTrees(one, { seed: 3, kind: 'close', sun, eye })
  const grow = (others) => growTrees(one, { seed: 3, kind: 'close', sun, eye, others })
  assert.deepEqual(grow(one).leaf, alone.leaf) // not by itself
  assert.ok(sunlit(grow([...one, ahead])) < sunlit(alone) * 0.9, `${sunlit(grow([...one, ahead]))} ${sunlit(alone)}`)
})

test('a young tree is no clipped ball: about as much leaf for its size as a grown one', () => {
  const leaf = (r) => { // metres of leaf for each of the crown as seen from the side
    const g = growTrees([[0, 6, 0, r]], { seed: 5, kind: 'close', sun, eye })
    let area = 0
    for (let i = 0; i < g.count; i++) area += g.place[i * 16] ** 2 + g.place[i * 16 + 1] ** 2 + g.place[i * 16 + 2] ** 2
    return area / (Math.PI * r * r)
  }
  assert.ok(leaf(1.7) < leaf(4.6) * 1.6, `${leaf(1.7)} ${leaf(4.6)}`)
})

test('the shade lies on the ground, wherever that is', () => {
  const height = (tree) => treeShade([tree]).geometry.attributes.position.getY(0)
  assert.ok(Math.abs(height([0, 5, 0, 4]) - 0.03) < 1e-6 && Math.abs(height([0, 5, 0, 4, 0.16]) - 0.19) < 1e-6)
})

test('the nearest come first, and the same trees grow every time', () => {
  const g = grown(), away = (i) => Math.hypot(...at(g, i).map((v, q) => v - eye[q]))
  for (let i = 1; i < g.count; i++) assert.ok(away(i) >= away(i - 1) - 1e-3)
  assert.deepEqual(grown().place, g.place)
})

test('nothing grows below where it could be seen', () => {
  const g = grown({ above: 6 })
  for (let i = 0; i < g.count; i++) assert.ok(at(g, i)[1] >= 6 - 1e-3)
})
