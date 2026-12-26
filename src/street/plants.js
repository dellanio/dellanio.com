import * as THREE from 'three'
import { sunDirection } from './shading'
import { growTrees, treeMaker, treeShade } from './trees'
import { LINE, SCHOOL } from './walk'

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

function leafy(roughness) {
  const m = new THREE.MeshStandardMaterial({ roughness, side: THREE.DoubleSide })
  m.defines = { STANDARD: '', OFFICE_LEAF: '' }
  return m
}

// Where the school and the palace stand (bake/north.py) there are no trees of the street.
const free = ([x, , z]) => z < -20 || z > 0 || x < 186 || x > 336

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
  return { near, beside: far.filter(close), far: far.filter((t) => !close(t) && free(t)) }
}

const SHARE = { high: 1, medium: 0.7, low: 0.4 }, sun = sunDirection.toArray()

// The trees around the school and the palace: one, broad, in the palace's garden, others between the two and beyond, a
// young one on the square. The last number is the height of the ground, where it is not the street's.
const NORTH = [[243.3, 5.4, -8.8, 4.6, 0.06], [257.6, 5.2, -19, 3.4, 0.06], [205, 4.6, -7, 2.8, 0.06], [193, 6.4, -14, 4.4], [336, 5, -5, 3.6], [343, 5.6, -11, 4.2], [352, 4.8, -7, 3.6], [324, 3, 25, 1.7, 0.16]]

// One piece at a time, as each takes a moment to grow and the visitor is already walking. `make` comes from buildPlants.
export function* northPlants(tier, make) {
  yield treeShade(NORTH)
  for (const [i, tree] of NORTH.entries()) yield* make(growTrees([tree], { seed: 97 + i, kind: 'close', share: SHARE[tier], sun, eye: [SCHOOL.start, SCHOOL.eye, SCHOOL.z], others: NORTH }))
}

export function buildPlants(tier) {
  const rand = random(41), group = new THREE.Group(), dummy = new THREE.Object3D(), tone = new THREE.Color()
  const share = SHARE[tier]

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

  const { near, beside, far } = trees(rand), make = treeMaker(tier === 'low' ? 512 : 1024)
  const plant = (list, kind, eye, more) => make(growTrees(list, { seed: 7 + group.children.length, kind, share, sun, eye, ...more }))
  // in groups, each sorted from where it is looked at, and left out when out of view: at most one end of the street is in it
  const [left, right] = [(t) => t[0] < 0, (t) => t[0] > 0], bank = (t) => t[2] > 100
  group.add(grass)
  group.add(...plant(near, 'close', [0, 1.9, 143], { above: 6 })) // the houses hide the rest
  group.add(...plant(beside.filter(left), 'close', [LINE.from, LINE.eye, LINE.z]), ...plant(beside.filter(right), 'close', [LINE.to, LINE.eye, LINE.z]))
  group.add(...plant(far.filter(bank), 'far', [0, LINE.eye, LINE.z]))
  group.add(...plant(far.filter((t) => !bank(t) && left(t)), 'far', [0, LINE.eye, LINE.z]), ...plant(far.filter((t) => !bank(t) && right(t)), 'far', [0, LINE.eye, LINE.z]))
  const shade = treeShade([...beside, ...far.filter((t) => !bank(t))])
  group.add(shade)
  return { group, make, unmirrored: [grass, shade] } // too small or too flat to tell in the river
}
