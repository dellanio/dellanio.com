/*
 * Trees that grow: a trunk, limbs, branches, and at their ends puffs of sprigs
 * cut from the picture of leaves.js. How far each sprig is from the sun and the
 * sky through the rest of the crown is worked out once, as it grows: neither the
 * sun nor the trees go anywhere.
 *
 * The growth, the tubes of the branches and the way sprigs are lit are adapted
 * from threejs-photoreal's procedural vegetation, which adapts room-at-dawn:
 *
 * MIT License. Copyright (c) 2026 cw.chang (github.com/ammosu/claude-threejs-photoreal)
 * Copyright (c) 2026 Leon Lin (github.com/Leonxlnx/room-at-dawn)
 * The permission notice is in leaves.js and holds for this file too.
 */
import * as THREE from 'three'
import { NEARBY, SIDE, paintLeaves, random } from './leaves.js'

const TURN = Math.PI * 2, GOLDEN = 2.39996
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
const plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

// How much there is of a tree seen from nearby, and of one that only closes the view.
export const DETAIL = {
  close: { limbs: 10, branches: 2.3, puff: 1.02, sprig: 0.92, sprigs: 3000, first: 0, bark: [7, 5, 3] },
  far: { limbs: 10, branches: 0, puff: 1.4, sprig: 1.25, sprigs: 950, first: NEARBY, bark: [5, 3, 0] },
}

// A young tree has smaller tufts and fewer of them: with those of a grown one it would be a clipped ball.
function sized(detail, r) {
  const k = Math.min(1, r / 3)
  return { ...detail, puff: detail.puff * k, sprig: detail.sprig * k, sprigs: detail.sprigs * k }
}

// What the leaves are multiplied by, from the shaded to the sunny ones: oiti, mango, sea almond.
const KINDS = [
  [[0.7, 0.72, 0.86], [1.0, 0.9, 1.0]],
  [[0.74, 0.68, 0.74], [1.12, 0.88, 0.9]],
  [[0.9, 0.84, 0.8], [1.24, 1.06, 0.94]],
]

function wood() {
  const position = [], normal = [], color = [], index = []
  return {
    position, normal, color, index,
    // A tube along points, thinner towards its end; `shade` from its start to its end.
    tube(points, radius, around, shade) {
      const base = position.length / 3, m = points.length
      let across = null
      for (let i = 0; i < m; i++) {
        const along = unit(plus(points[Math.min(m - 1, i + 1)], points[Math.max(0, i - 1)], -1))
        across ??= cross(along, Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])
        across = unit(plus(across, along, -dot(across, along)))
        const other = cross(along, across), k = lerp(shade[0], shade[1], i / (m - 1))
        for (let j = 0; j < around; j++) {
          const a = (j / around) * TURN, n = [0, 1, 2].map((q) => across[q] * Math.cos(a) + other[q] * Math.sin(a))
          position.push(...plus(points[i], n, radius[i]))
          normal.push(...n)
          const tone = k * (0.7 + 0.6 * (((j * 7 + i * 3) % 5) / 4))
          color.push(0.098 * tone, 0.085 * tone, 0.068 * tone)
        }
        if (i) for (let j = 0; j < around; j++) {
          const b = base + i * around, a = b - around, q = (j + 1) % around
          index.push(a + j, a + q, b + j, b + j, a + q, b + q)
        }
      }
    },
  }
}

// A shoot: each step wavers, and leans up or down a little more than the one before.
function shoot(rand, from, way, long, steps, up, down, waver) {
  const bell = () => (rand() + rand() + rand() - 1.5) * 1.15, step = long / steps, w = waver * Math.sqrt(step)
  const points = [from], ways = [way]
  for (let i = 1; i <= steps; i++) {
    way = unit([way[0] + bell() * w, way[1] + lerp(up, down, i / steps) * step + bell() * w * 0.7, way[2] + bell() * w])
    points.push((from = plus(from, way, step)))
    ways.push(way)
  }
  return { points, ways, steps }
}
function along({ points, ways, steps }, t) {
  const f = clamp(t) * steps, i = Math.min(steps - 1, Math.floor(f))
  return [plus(points[i], plus(points[i + 1], points[i], -1), f - i), ways[i]]
}
// Leaves `way` by the angle `a`, turned by `round` about it (0 is level).
function part(way, a, round) {
  const flat = cross(way, [0, 1, 0]), level = Math.hypot(...flat) < 0.2 ? unit(cross(way, [1, 0, 0])) : unit(flat), up = cross(level, way)
  const c = Math.cos(a), x = Math.cos(round) * Math.sin(a), y = Math.sin(round) * Math.sin(a)
  return unit([0, 1, 2].map((q) => way[q] * c + level[q] * x + up[q] * y))
}

// Trunk, limbs and branches of one tree, and the puffs of leaves they carry.
function skeleton(rand, [x, middle, z, r], detail, bark) {
  const top = middle + r * 0.9, low = Math.max(middle - r * 0.78, 1.5), puffs = []
  const between = (a, b) => a + (b - a) * rand(), thick = 0.08 + r * 0.028
  const trunk = shoot(rand, [x, -0.3, z], unit([between(-0.06, 0.06), 1, between(-0.06, 0.06)]), lerp(low, top, 0.55) + 0.3, 6, 0, 0, 0.05)
  const girth = (t) => thick * (1 - 0.55 * t) * (1 + 0.8 * Math.exp(-t * 14))
  bark.tube(trunk.points, trunk.points.map((_, i) => girth(i / 6)), detail.bark[0], [1, 0.35])
  const fork = clamp((low + 0.3) / (lerp(low, top, 0.55) + 0.3), 0.2, 0.8), turn = between(0, TURN)
  const puff = (at, size) => puffs.push([...at, size * between(0.8, 1.2)])
  for (let i = 0; i < detail.limbs; i++) {
    const f = i / (detail.limbs - 1), t = lerp(fork, 1, f ** 0.8), [from] = along(trunk, t)
    const a = turn + i * GOLDEN + between(-0.3, 0.3), slant = lerp(1.42, 0.15, f ** 1.1) + between(-0.1, 0.1)
    const room = Math.max(r - detail.puff * 0.75, r * 0.6)
    const long = Math.min(room / Math.max(Math.sin(slant), 0.4), (top - detail.puff * 0.6 - from[1]) / Math.max(Math.cos(slant), 0.3)) * between(0.88, 1.05)
    const limb = shoot(rand, from, [Math.sin(slant) * Math.cos(a), Math.cos(slant), Math.sin(slant) * Math.sin(a)], long, 5, 0.16, -0.06, 0.1)
    const at = (q) => Math.min(girth(t) * 0.75, 0.03 + long * 0.017) * (1 - q) ** 0.75 + 0.012
    bark.tube(limb.points, limb.points.map((_, q) => at(q / 5)), detail.bark[1], [0.6, 0.3])
    puff(limb.points[5], detail.puff)
    const n = detail.branches ? Math.round(long * detail.branches) : 4
    if (!detail.branches) puff(along(limb, 0.45)[0], detail.puff)
    for (let j = 0; j < n; j++) {
      const q = lerp(0.28, 0.97, (j + between(0.15, 0.85)) / n), [p, way] = along(limb, q)
      const l = clamp(long * lerp(0.55, 0.22, q) * between(0.7, 1.15), 0.5, 2.6), d = part(way, between(0.65, 1.15), j * GOLDEN + between(-0.5, 0.5))
      if (d[1] < -0.2) d[1] *= 0.3
      const branch = shoot(rand, p, unit(d), l, 3, 0.16, -0.1, 0.16)
      if (detail.bark[2]) bark.tube(branch.points, branch.points.map((_, k) => Math.min(at(q) * 0.65, 0.012 + l * 0.011) * (1 - k / 3) ** 0.8 + 0.006), detail.bark[2], [0.4, 0.3])
      puff(branch.points[3], detail.puff * 0.9)
      if (detail.branches && l > 1.1) puff(along(branch, 0.5)[0], detail.puff * 0.7)
    }
  }
  return { puffs, middle: [x, lerp(low, top, 0.45), z], size: [r, (top - low) / 2, r] }
}

// Metres of foliage between a point and the open, going one way.
function through(puffs, px, py, pz, way) {
  let sum = 0
  for (let i = 0; i < puffs.length; i++) {
    const [x, y, z, r] = puffs[i], dx = x - px, dy = y - py, dz = z - pz
    const ahead = dx * way[0] + dy * way[1] + dz * way[2], off = r * r * 0.7 - (dx * dx + dy * dy + dz * dz - ahead * ahead)
    if (off <= 0) continue
    const half = Math.sqrt(off)
    if (ahead + half > 0) sum += ahead + half - Math.max(ahead - half, 0)
  }
  return sum
}

// Grows the trees of `list` ([x, height of the middle, z, radius]): numbers for the graphics card, nearest sprigs to
// `eye` first, so that what they hide costs nothing. `share` thins the leaves, and makes each sprig larger instead.
// `others` are trees grown apart that may stand in the sun's way.
export function growTrees(list, { seed, kind, share = 1, sun, eye, above = -Infinity, others = [] }) {
  const rand = random(seed), between = (a, b) => a + (b - a) * rand(), bell = () => (rand() + rand() + rand() - 1.5) * 1.15
  const detail = DETAIL[kind], bark = wood(), cards = []
  const crowns = list.map((tree) => ({ ...skeleton(rand, tree, sized(detail, tree[3]), bark), own: sized(detail, tree[3]) }))
  crowns.forEach(({ puffs, middle, size, own }) => {
    const [shade, light] = KINDS[Math.floor(rand() ** 1.4 * KINDS.length)], tone = between(0.86, 1.14)
    // other crowns in the sun's way
    const beside = [...crowns.map((c) => [...c.middle, c.size[0] * 0.9]), ...others.map(([x, y, z, r]) => [x, y, z, r * 0.9])].filter(([x, , z]) => { const away = Math.hypot(x - middle[0], z - middle[2]); return away > 0 && away < 22 })
    const each = (own.sprigs * share) / puffs.length, large = own.sprig / Math.sqrt(share)
    let owed = 0
    for (const [x, y, z, r] of puffs) {
      for (owed += each; owed >= 1; owed--) {
        const up = between(-0.75, 1), a = between(0, TURN), flat = Math.sqrt(1 - up * up), way = [flat * Math.cos(a), up, flat * Math.sin(a)]
        const far = r * (0.45 + 0.55 * Math.sqrt(rand())), p = [x + way[0] * far, y + way[1] * far * 0.82, z + way[2] * far]
        if (p[1] < above) continue
        const out = unit([0, 1, 2].map((q) => (p[q] - middle[q]) / size[q]))
        const face = unit([0, 1, 2].map((q) => way[q] * 0.7 + out[q] * 0.35 + (q === 1 ? 0.3 : 0) + bell() * 0.4))
        const sunny = Math.exp(-0.75 * through(puffs, ...p, sun) - 0.28 * through(beside, ...p, sun))
        const slope = unit([bell(), 0.55, bell()])
        const sky = 0.5 * Math.exp(-0.5 * through(puffs, ...p, [0, 1, 0])) + 0.5 * Math.exp(-0.5 * through(puffs, ...p, slope))
        const mix = clamp(0.25 + 0.45 * rand() + 0.4 * (sky - 0.4)), k = tone * between(0.9, 1.1), odd = rand() < 0.012
        cards.push({
          p, face, turn: between(0, TURN), size: large * between(0.78, 1.22), tile: detail.first + Math.floor(rand() * NEARBY), phase: rand(),
          out: unit([0, 1, 2].map((q) => way[q] * 0.6 + out[q] * 0.6 + (q === 1 ? 0.12 : 0))), sunny, sky: 0.16 + 0.84 * sky,
          tint: odd ? [1.45 * k, 1.05 * k, 0.6 * k] : [0, 1, 2].map((q) => lerp(shade[q], light[q], mix) * k),
        })
      }
    }
  })
  const from = (c) => (c.p[0] - eye[0]) ** 2 + (c.p[1] - eye[1]) ** 2 + (c.p[2] - eye[2]) ** 2
  for (const c of cards) c.away = from(c)
  cards.sort((a, b) => a.away - b.away)
  const n = cards.length, place = new Float32Array(n * 16), tint = new Float32Array(n * 3), leaf = new Float32Array(n * 4), crown = new Float32Array(n * 4)
  cards.forEach(({ p, face, turn, size, tile, phase, out, sunny, sky, tint: t }, i) => {
    const level = unit(cross(Math.abs(face[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], face)), other = cross(face, level), c = Math.cos(turn), s = Math.sin(turn)
    const u = plus([level[0] * c, level[1] * c, level[2] * c], other, s), v = cross(face, u)
    place.set([u[0] * size, u[1] * size, u[2] * size, 0, v[0] * size, v[1] * size, v[2] * size, 0, face[0] * size, face[1] * size, face[2] * size, 0, ...p, 1], i * 16)
    tint.set(t, i * 3)
    leaf.set([(tile % SIDE) / SIDE, Math.floor(tile / SIDE) / SIDE, phase, sunny], i * 4)
    crown.set([...out, sky], i * 4)
  })
  return { bark, count: n, place, tint, leaf, crown }
}

// A breeze that goes along the street in slow gusts. It moves whatever is at a place, wood or leaf, alike, so that they
// stay together; little of it down by the trunk.
const BREEZE = /* glsl */ `
uniform float sTime;
vec3 breeze(vec3 p) {
  float h = clamp((p.y - 1.5) / 9.0, 0.0, 1.5), t = sTime;
  float gust = 0.5 + 0.5 * sin(t * 0.31 - p.x * 0.045 + 1.7 * sin(t * 0.113 + p.z * 0.03));
  vec3 stir = vec3(sin(t * 1.1 + p.x * 0.9 + p.y * 0.7), 0.5 * sin(t * 1.45 + p.z * 1.1 + p.x * 0.8), sin(t * 0.93 + p.z * 0.8 - p.y * 0.6));
  return h * h * (0.02 + 0.07 * gust) * vec3(0.95, -0.1, -0.3) + h * (0.008 + 0.026 * gust) * stir;
}
`
const swap = (shader, stage, from, to) => {
  if (!shader[stage].includes(from)) throw new Error(`three.js changed: "${from}" not found`)
  shader[stage] = shader[stage].replace(from, to)
}

function barkMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true })
  m.onBeforeCompile = function (shader) {
    THREE.MeshStandardMaterial.prototype.onBeforeCompile.call(this, shader)
    swap(shader, 'vertexShader', '#include <common>', `#include <common>\n${BREEZE}`)
    swap(shader, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\n  transformed += breeze(position);')
  }
  m.customProgramCacheKey = () => 'street-bark'
  return m
}

function leafMaterial({ map, normalMap }) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 })
  m.defines = { STANDARD: '', OFFICE_LEAF: '', OFFICE_RELIEF: '' }
  m.onBeforeCompile = function (shader) {
    THREE.MeshStandardMaterial.prototype.onBeforeCompile.call(this, shader)
    swap(shader, 'vertexShader', '#include <common>', `#include <common>
${BREEZE}
attribute vec4 leaf; // its sprig in the picture, a number of its own, and how much of the sun gets to it
attribute vec4 crown; // the way out of the crown, and how much of the sky it sees
varying vec3 tOut;
varying vec2 tLight;`)
    swap(shader, 'vertexShader', '#include <uv_vertex>', `#include <uv_vertex>
  vMapUv = vNormalMapUv = leaf.xy + vec2(leaf.z > 0.5 ? uv.x : 1.0 - uv.x, uv.y) / ${SIDE.toFixed(1)};
  tOut = mat3(viewMatrix) * crown.xyz;
  tLight = vec2(leaf.w, crown.w);`)
    swap(shader, 'vertexShader', '#include <begin_vertex>', `#include <begin_vertex>
  transformed.z += (position.x * sin(sTime * (4.0 + 3.0 * leaf.z) + leaf.z * 40.0) + position.y * sin(sTime * (3.1 + 2.0 * leaf.z) + leaf.z * 90.0)) * 0.05;`)
    swap(shader, 'vertexShader', '#include <project_vertex>', `
  vec4 mvPosition = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  mvPosition.xyz += breeze(instanceMatrix[3].xyz);
  mvPosition = viewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;`)
    swap(shader, 'fragmentShader', '#include <common>', '#include <common>\nvarying vec3 tOut;\nvarying vec2 tLight;')
    // a crown is lit as the round thing it is, and only then as so many leaves
    swap(shader, 'fragmentShader', '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(mix(normal, normalize(tOut), 0.5));')
    swap(shader, 'fragmentShader', '#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n  reflectedLight.directDiffuse *= tLight.x;\n  reflectedLight.directSpecular *= tLight.x * 0.5;')
    swap(shader, 'fragmentShader', '#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= tLight.y;\n  reflectedLight.indirectSpecular *= tLight.y * tLight.y;')
  }
  m.customProgramCacheKey = () => 'street-leaf'
  return m
}

function pictures(size) {
  const { colour, relief } = paintLeaves(size)
  const texture = (data, space) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
    Object.assign(t, { colorSpace: space, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, needsUpdate: true })
    return t
  }
  const map = texture(colour[0].data, THREE.SRGBColorSpace), normalMap = texture(relief, THREE.NoColorSpace)
  map.mipmaps = colour
  normalMap.generateMipmaps = true
  return { map, normalMap }
}

// Makes meshes, [leaves, bark], of what growTrees returns; all share the same two materials.
export function treeMaker(size) {
  const leaves = leafMaterial(pictures(size)), wooden = barkMaterial()
  return (grown) => {
    const { bark, count, place, tint, leaf, crown } = grown
    // a sprig: not quite flat, its middle stands out
    const card = new THREE.BufferGeometry()
    card.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, -0.06, 0.5, -0.5, -0.06, 0.5, 0.5, -0.06, -0.5, 0.5, -0.06, 0, 0, 0.1], 3))
    card.setAttribute('normal', new THREE.Float32BufferAttribute([-0.3, -0.3, 0.9, 0.3, -0.3, 0.9, 0.3, 0.3, 0.9, -0.3, 0.3, 0.9, 0, 0, 1], 3))
    card.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0.5, 0.5], 2))
    card.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])
    card.setAttribute('leaf', new THREE.InstancedBufferAttribute(leaf, 4))
    card.setAttribute('crown', new THREE.InstancedBufferAttribute(crown, 4))
    const sprigs = new THREE.InstancedMesh(card, leaves, count)
    sprigs.instanceMatrix = new THREE.InstancedBufferAttribute(place, 16)
    sprigs.instanceColor = new THREE.InstancedBufferAttribute(tint, 3)
    const g = new THREE.BufferGeometry()
    for (const name of ['position', 'normal', 'color']) g.setAttribute(name, new THREE.Float32BufferAttribute(bark[name], 3))
    g.setIndex(bark.index)
    return [sprigs, new THREE.Mesh(g, wooden)]
  }
}

// The shade that a crown leaves on the ground around the trunk, which the sun's shadow, drawn for the houses, leaves out.
export function treeShade(list) {
  const rings = [[0, 0.62], [0.45, 0.5], [0.8, 0.24], [1.15, 0]], around = 20, position = [], color = [], index = []
  for (const [x, , z, r, ground = 0] of list) {
    const base = position.length / 3
    for (const [far, dark] of rings) for (let j = 0; j < around; j++) {
      const a = (j / around) * TURN, wide = far * r * (1 + 0.1 * Math.sin(a * 3 + x))
      position.push(x + Math.cos(a) * wide, ground + 0.03, z + Math.sin(a) * wide)
      color.push(0.02, 0.018, 0.012, dark)
    }
    for (let i = 1; i < rings.length; i++) for (let j = 0; j < around; j++) {
      const b = base + i * around, a = b - around, q = (j + 1) % around
      index.push(a + j, a + q, b + j, b + j, a + q, b + q)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4))
  g.setIndex(index)
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }))
}
