import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Trees: a trunk that forks into limbs, and at the end of each limb a rounded
// mass of sprays (maps/leaves.webp), with sky between the masses. Each spray is a
// small folded card. What lies deep in the crown gets less sky (`shade`) and less
// sun (worked out on the way, from `crown`: see STREET_TREE in shading.js).
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const up = v(0, 1, 0)

// A branch as a bent tube of `sides` faces, thinning from one end to the other.
function limb(points, r0, r1, sides) {
  const curve = new THREE.CatmullRomCurve3(points), rings = points.length * 2, position = [], normal = [], index = []
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, p = curve.getPoint(t), d = curve.getTangent(t), r = r0 + (r1 - r0) * t ** 0.8
    const a = v().crossVectors(d, Math.abs(d.y) > 0.9 ? v(1, 0, 0) : up).normalize(), b = v().crossVectors(d, a)
    for (let k = 0; k < sides; k++) {
      const n = v().addScaledVector(a, Math.cos(k / sides * 6.2832)).addScaledVector(b, Math.sin(k / sides * 6.2832))
      position.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r)
      normal.push(n.x, n.y, n.z)
      if (i < rings) {
        const q = i * sides + k, w = i * sides + (k + 1) % sides
        index.push(q, w, q + sides, w, w + sides, q + sides)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setIndex(index)
  return g
}

// One tree, its crown's middle at the height `CROWN` and about 1 wide each way.
export const CROWN = 1.35
export function growTree(rand, { masses, sprays, size, flat = 0.78, sides = 6, twigs = true }) {
  const middle = v(0, CROWN, 0), wood = [], ends = []
  const some = (r) => v((rand() - 0.5) * r, (rand() - 0.5) * r, (rand() - 0.5) * r)
  const fork = v((rand() - 0.5) * 0.1, CROWN - 0.7 * flat - rand() * 0.1, (rand() - 0.5) * 0.1), head = v(fork.x * 1.6, fork.y + 0.3 * flat, fork.z * 1.6)
  wood.push(limb([v(), v(fork.x * 0.2 + 0.015, fork.y * 0.5, fork.z * 0.9), fork, head], 0.064, 0.03, sides + 1))
  for (let i = 0; i < masses; i++) {
    // spread over the crown like the seeds of a sunflower, the last ones on top
    const t = (i + 0.5) / masses, y = -0.42 + 1.24 * t, a = i * 2.39996 + rand() * 0.7, out = Math.sqrt(Math.max(0.03, 1 - (y * 0.86) ** 2)) * (0.6 + 0.14 * rand())
    ends.push({ at: v(Math.cos(a) * out, CROWN + y * 0.62 * flat, Math.sin(a) * out), r: 0.27 + 0.13 * rand(), a: Math.atan2(Math.sin(a), Math.cos(a)) + Math.PI })
  }
  // a few boughs leave the trunk, each at its own height, and part again on the way to their masses
  const boughs = twigs ? 4 : 3
  for (let b = 0; b < boughs; b++) {
    const mine = ends.filter(({ a }) => Math.floor(a / 6.2833 * boughs) === b)
    if (!mine.length) continue
    const goal = mine.reduce((sum, { at }) => sum.add(at), v()).divideScalar(mine.length)
    const from = v().lerpVectors(fork, head, (b * 0.618) % 1), knee = v().lerpVectors(from, goal, 0.56).add(some(0.1)).add(v(0, -0.05, 0))
    wood.push(limb([from, v().lerpVectors(from, knee, 0.45).add(some(0.05)).add(v(0, -0.035, 0)), knee], 0.034, 0.02, sides))
    for (const { at } of mine) wood.push(limb([knee, v().lerpVectors(knee, at, 0.5).add(some(0.09)).add(v(0, 0.03, 0)), at], 0.017, 0.005, Math.max(3, sides - 2)))
  }
  const position = [], normal = [], uv = [], shade = [], crown = [], index = []
  const push = (p, n, s, a, b) => {
    position.push(p.x, p.y, p.z)
    normal.push(n.x, n.y, n.z)
    uv.push(a, b)
    shade.push(s, s, s)
    crown.push(p.x - middle.x, (p.y - middle.y) / flat, p.z - middle.z)
  }
  for (let i = 0; i < sprays; i++) {
    const { at, r } = ends[i % ends.length]
    // on the outside of its mass, few underneath
    const y = rand() * 1.75 - 0.75, a = rand() * 6.2832, h = Math.sqrt(Math.max(0, 1 - y * y))
    const out = v(h * Math.cos(a), y, h * Math.sin(a)), far = r * (0.55 + 0.5 * Math.sqrt(rand()))
    const p = v(at.x + out.x * far, at.y + out.y * far * 0.82, at.z + out.z * far)
    const whole = v(p.x, (p.y - CROWN) / flat, p.z), away = whole.length()
    const n = out.clone().multiplyScalar(0.62).addScaledVector(whole.clone().normalize(), 0.5).add(v(0, 0.12, 0)).normalize()
    // the card leans off its mass by chance, or one would see it on edge all around the rim
    const face = n.clone().add(v(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(1.5)).normalize()
    const side = v().crossVectors(face, Math.abs(face.y) > 0.9 ? v(1, 0, 0) : up).normalize(), top = v().crossVectors(side, face)
    const turn = rand() * 6.2832, c = Math.cos(turn), s = Math.sin(turn), half = size * (0.75 + 0.5 * rand()) / 2
    const u = side.clone().multiplyScalar(c).addScaledVector(top, s), w = top.clone().multiplyScalar(c).addScaledVector(side, -s)
    const cu = Math.floor(rand() * 2) / 2, cv = Math.floor(rand() * 2) / 2, first = position.length / 3
    const dark = THREE.MathUtils.clamp(0.34 + 0.75 * (away - 0.3) + 0.2 * out.y + 0.12 * whole.y, 0.22, 1) * (0.88 + 0.24 * rand())
    for (let k = 0; k <= 2; k++) for (let j = 0; j <= 1; j++) {
      const q = p.clone().addScaledVector(u, (k - 1) * half).addScaledVector(w, (j * 2 - 1) * half).addScaledVector(face, k === 1 ? half * 0.32 : 0)
      push(q, n.clone().addScaledVector(u, (k - 1) * 0.28).addScaledVector(w, (j - 0.5) * 0.5).normalize(), dark, cu + k * 0.25, cv + j * 0.5)
      if (k < 2 && j < 1) index.push(first + k * 2, first + k * 2 + 2, first + k * 2 + 1, first + k * 2 + 1, first + k * 2 + 2, first + k * 2 + 3)
    }
  }
  const leaves = new THREE.BufferGeometry()
  for (const [name, list, n] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', shade, 3], ['crown', crown, 3]]) leaves.setAttribute(name, new THREE.Float32BufferAttribute(list, n))
  leaves.setIndex(index)
  const bark = mergeGeometries(wood), dim = new Float32Array(bark.attributes.position.count * 3)
  for (let i = 0; i < dim.length / 3; i++) dim.fill(1 - 0.72 * THREE.MathUtils.smoothstep(bark.attributes.position.getY(i), CROWN - 0.72 * flat, CROWN - 0.2 * flat), i * 3, i * 3 + 3) // under the leaves
  bark.setAttribute('color', new THREE.BufferAttribute(dim, 3))
  return { leaves, wood: bark }
}

export function leafMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true })
  m.defines = { STANDARD: '', OFFICE_LEAF: '', STREET_TREE: '' }
  return m
}

// Under each tree the ground gets less sky: a disc that darkens it, more towards the trunk.
function shades(list) {
  const position = [0, 0, 0], colour = [0, 0, 0, 0.62], index = []
  for (const [ring, [r, dark]] of [[0.16, 0.5], [0.55, 0.3], [1.15, 0]].entries()) for (let k = 0; k < 16; k++) {
    const a = k / 16 * 6.2832, here = 1 + ring * 16 + k, next = 1 + ring * 16 + (k + 1) % 16
    position.push(Math.cos(a) * r, 0, Math.sin(a) * r)
    colour.push(0, 0, 0, dark)
    if (ring) index.push(here - 16, next, here, here - 16, next - 16, next)
    else index.push(0, next, here)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 4))
  g.setIndex(index)
  const discs = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), list.length), at = new THREE.Matrix4()
  list.forEach(([x, , z, r], i) => discs.setMatrixAt(i, at.makeScale(r, 1, r).setPosition(x, z > 100 || x < -330 || x > 430 ? 0.21 : 0.03, z))) // the ground's height there: bake/ground.py
  return discs
}

// Plants `list` ([x, height of the crown's middle, z, its radius]) with a few kinds of tree.
export function plant(rand, list, kinds, material, bark) {
  const meshes = [shades(list)], at = new THREE.Object3D(), tone = new THREE.Color()
  kinds.forEach((kind, k) => {
    const mine = list.filter((_, i) => i % kinds.length === k)
    if (!mine.length) return
    const leaves = new THREE.InstancedMesh(kind.leaves, material, mine.length), wood = new THREE.InstancedMesh(kind.wood, bark, mine.length)
    mine.forEach(([x, y, z, r], i) => {
      at.position.set(x, -0.15, z)
      at.rotation.set(0, rand() * 6.2832, 0)
      at.scale.set(r, (y + 0.15) / CROWN, r)
      at.updateMatrix()
      leaves.setMatrixAt(i, at.matrix)
      wood.setMatrixAt(i, at.matrix)
      leaves.setColorAt(i, tone.setHSL(0.195 + rand() * 0.07, 0.33 + rand() * 0.13, 0.1 + rand() * 0.045))
    })
    meshes.push(leaves, wood)
  })
  return meshes
}
