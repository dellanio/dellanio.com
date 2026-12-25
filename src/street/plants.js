import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LINE } from './walk'

// Grass on the river's edge, the trees behind the houses and those that close
// the view up and down the river.
function random(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
}

function tuft(rand, blades) {
  const position = [], index = []
  for (let b = 0; b < blades; b++) {
    const a = rand() * 6.283, x = (rand() - 0.5) * 0.1, z = (rand() - 0.5) * 0.1
    const h = 0.09 + rand() * 0.17, lean = 0.03 + rand() * 0.15, w = 0.0035 + rand() * 0.003
    const [c, s] = [Math.cos(a), Math.sin(a)], first = position.length / 3
    for (let i = 0; i <= 3; i++) {
      const t = i / 3, out = lean * t * t, up = h * t * (1 - 0.25 * t), half = w * (1 - t * 0.85)
      position.push(x + c * out - s * half, up, z + s * out + c * half, x + c * out + s * half, up, z + s * out - c * half)
      if (i < 3) index.push(first + i * 2, first + i * 2 + 1, first + i * 2 + 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function sprig(rand, leaves, size) {
  const parts = []
  for (let i = 0; i < leaves; i++) {
    const l = size * (0.7 + rand() * 0.6), g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, l * 0.3, 0.03, l * 0.5, 0, 0, l, -l * 0.3, 0.03, l * 0.5], 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    g.rotateX((rand() - 0.6) * 2)
    g.rotateY(rand() * 6.283)
    g.translate((rand() - 0.5) * 0.8, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.8)
    parts.push(g)
  }
  const g = mergeGeometries(parts)
  g.computeVertexNormals()
  return g
}

// The inside of a crown: a lumpy ball, dark, that keeps the sky from showing
// through where the leaves are few.
function clump(rand, detail) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'))
  const p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    v.multiplyScalar(0.84 + 0.13 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 6) + 0.1 * Math.sin(v.z * 9 + v.x * 7) + rand() * 0.12)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

function leafy(roughness, side = THREE.DoubleSide) {
  const m = new THREE.MeshStandardMaterial({ roughness, side })
  m.defines = { STANDARD: '', OFFICE_LEAF: '' }
  return m
}

// x, height of the middle, z, radius
function trees(rand) {
  const near = [[-24, 10.5, -27, 5], [-16, 12, -31, 6], [-9, 11, -28, 4.6], [21, 9.5, -30, 5], [30, 9.4, -27, 4.4], [39, 9.6, -30, 4.8]]
  const far = []
  const row = (from, to, step, at) => { for (let q = from; q < to; q += step * (0.75 + rand() * 0.5)) far.push(at(q)) }
  row(-330, 440, 15, (x) => [x, 4.4 + rand() * 2.4, 148 + rand() * 9, 4.6 + rand() * 2]) // the other bank
  row(91, 430, 10, (x) => [x > 106 && x < 138 ? x + 32 : x, 4.6 + rand() * 2.6, -6 - rand() * 9, 4.4 + rand() * 2]) // the street further on
  row(-330, -62, 10, (x) => [x, 4.6 + rand() * 2.6, -6 - rand() * 9, 4.4 + rand() * 2])
  row(-10, 150, 10, (z) => [438 + rand() * 8, 5 + rand() * 3, z, 5.5 + rand() * 2.5]) // where the river bends
  row(-10, 150, 10, (z) => [-338 - rand() * 8, 5 + rand() * 3, z, 5.5 + rand() * 2.5])
  // those that one walks close to need more than a shape
  const close = ([x, , z]) => z < 0 && x > LINE.from - 85 && x < LINE.to + 85
  return { near, beside: far.filter(close), far: far.filter((t) => !close(t)) }
}

function grow(rand, list, each, leaf, detail, lift, core = 1) {
  const dummy = new THREE.Object3D(), tone = new THREE.Color()
  const balls = 8, leaves = new THREE.InstancedMesh(leaf, leafy(0.6), each * list.length)
  const cores = new THREE.InstancedMesh(clump(rand, detail), leafy(0.95, THREE.FrontSide), balls * list.length)
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 1, 6), new THREE.MeshStandardMaterial({ color: '#4d4238', roughness: 0.95 }), list.length)
  let k = 0, n = 0
  list.forEach(([cx, cy, cz, r], t) => {
    const hue = 0.225 + rand() * 0.05, deep = 0.8 + rand() * 0.35
    const parts = Array.from({ length: balls }, (_, i) => {
      const a = (i / balls) * 6.283 + rand(), out = i ? r * (0.3 + 0.5 * rand()) : 0
      return [cx + Math.cos(a) * out, cy + (rand() - 0.45) * r * 0.95 + (i ? 0 : r * 0.4), cz + Math.sin(a) * out, r * (0.26 + rand() * 0.3)]
    })
    for (const [x, y, z, b] of parts) {
      dummy.position.set(x, y, z)
      dummy.rotation.set(rand() * 6, rand() * 6, 0)
      dummy.scale.set(b * core, b * 0.82 * core, b * core)
      dummy.updateMatrix()
      cores.setMatrixAt(n, dummy.matrix)
      cores.setColorAt(n++, tone.setHSL(hue, 0.28, 0.05 * deep))
    }
    for (let i = 0; i < each; i++, k++) {
      const [bx, by, bz, b] = parts[i % balls], a = rand() * 6.283, y = rand() * 1.8 - 0.8, h = Math.sqrt(Math.max(1 - y * y, 0)), d = b * (0.84 + 0.42 * rand() ** 2)
      dummy.position.set(bx + h * Math.cos(a) * d, by + y * d * 0.85, bz + h * Math.sin(a) * d)
      dummy.rotation.set(rand() * 3, rand() * 6.283, rand() * 3)
      dummy.scale.setScalar(lift * (0.8 + rand() * 0.7))
      dummy.updateMatrix()
      leaves.setMatrixAt(k, dummy.matrix)
      leaves.setColorAt(k, tone.setHSL(hue + (rand() - 0.5) * 0.04, 0.27 + rand() * 0.14, deep * (0.07 + rand() * 0.06 + 0.03 * y)))
    }
    dummy.position.set(cx, cy / 2 - 0.3, cz)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, cy, 1)
    dummy.updateMatrix()
    trunks.setMatrixAt(t, dummy.matrix)
  })
  return [leaves, cores, trunks]
}

export function buildPlants(tier) {
  const rand = random(41), group = new THREE.Group(), dummy = new THREE.Object3D(), tone = new THREE.Color()
  const share = { high: 1, medium: 0.7, low: 0.4 }[tier]

  // grass: thick along the kerb and over the coping, thin where people walk
  const grass = new THREE.InstancedMesh(tuft(rand, 9), leafy(0.8), Math.round(5600 * share))
  const dry = [new THREE.Color('#a58e63'), new THREE.Color('#8d8a52'), new THREE.Color('#777C45'), new THREE.Color('#5d6a34')]
  for (let i = 0; i < grass.count; i++) {
    const near = rand() < 0.75, x = near ? -44 + rand() * 88 : -90 + rand() * 200
    const patch = Math.sin(x * 0.55) + Math.sin(x * 1.37 + 2) + Math.sin(x * 3.1 + 1)
    const edge = rand()
    const z = edge < 0.45 ? 21.15 + rand() * 0.75 : edge < 0.62 ? 16.45 + rand() * 0.4 : 17 + rand() * 4.4
    dummy.position.set(x, z > 21.5 ? 0.03 : -0.01, z)
    dummy.rotation.set((rand() - 0.5) * 0.4, rand() * 6.283, (rand() - 0.5) * 0.4)
    dummy.scale.setScalar(patch + rand() * 2.6 < 0.3 && edge > 0.45 ? 0.0001 : 0.55 + rand() * 0.9)
    dummy.updateMatrix()
    grass.setMatrixAt(i, dummy.matrix)
    grass.setColorAt(i, tone.copy(dry[Math.floor(rand() * 4)]).multiplyScalar(0.7 + rand() * 0.5))
  }
  grass.receiveShadow = true

  const { near, beside, far } = trees(rand), wider = 1 / Math.sqrt(share)
  const close = grow(rand, near, Math.round(1500 * share), sprig(rand, 11, 0.3), 2, wider)
  const distant = grow(rand, far, Math.round(150 * share), sprig(rand, 9, 0.42), 1, 2.1 * wider)
  // one end of the street and the other apart: at most one of them is in view
  const ends = [beside.filter(([x]) => x < 0), beside.filter(([x]) => x > 0)].map((list) => grow(rand, list, Math.round(1300 * share), sprig(rand, 12, 0.26), 2, 1.25 * wider, 0.8))
  group.add(grass, ...close, ...distant, ...ends.flat())
  // too small to tell in the river: there the trees are their rounded insides
  return { group, unmirrored: [grass, close[0], distant[0], ends[0][0], ends[1][0]] }
}
