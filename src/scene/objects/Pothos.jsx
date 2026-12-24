import React, { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Cyl } from '../primitives'
import { surfaceMaps } from '../render/surfaces'

// Golden pothos trailing from its pot. The leaves are cut along the outline that
// render/bake/surfaces.py (POTHOS) draws them with: half a leaf one metre long,
// from the notch at the stalk, round the lobe, to the tip.
const OUTLINE = [[0, 0], [0.09, -0.08], [0.22, -0.115], [0.345, -0.065], [0.415, 0.07], [0.425, 0.23],
  [0.402, 0.41], [0.335, 0.59], [0.232, 0.765], [0.12, 0.9], [0.043, 0.978], [0, 1.03]]
const ROWS = 16, COLS = 5
const MARGIN = new THREE.SplineCurve(OUTLINE.map((p) => new THREE.Vector2(...p))).getSpacedPoints(ROWS)

let seed = 20
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const spread = (amount) => (rand() * 2 - 1) * amount

// A blade hanging from the origin down -y, its glossy face to +z. It folds along
// the midrib, rolls its margins back, arches to the tip and ripples at the edge.
function blade({ size, fold, arch, twist, ripple, art, flip, tint }) {
  const position = [], uv = [], color = [], index = []
  const phase = [rand() * 6.3, rand() * 6.3]
  const point = (side, row, col) => {
    const t = row / ROWS, s = col / COLS, edge = MARGIN[row]
    const x = side * edge.x * s
    const y = t * t + (edge.y - t * t) * s - 0.32 * edge.x * s * (1 - s)
    let lift = fold * (Math.abs(x) - 1.9 * x * x) + ripple * s * s * Math.sin(t * 13 + phase[side > 0 ? 1 : 0]) + 0.35 * Math.max(0, -y)
    const turn = twist * y, across = x * Math.cos(turn) - lift * Math.sin(turn)
    lift = x * Math.sin(turn) + lift * Math.cos(turn)
    const a = arch * y
    position.push(across * size, (-Math.sin(a) / arch - lift * Math.sin(a)) * size, (-(1 - Math.cos(a)) / arch + lift * Math.cos(a)) * size)
    uv.push(((flip * x) / 1.24 + 0.5 + (art % 2)) / 2, 1 - ((y + 0.17) / 1.24 + (art >> 1)) / 2)
    color.push(...tint)
    return position.length / 3 - 1
  }
  const midrib = Array.from({ length: ROWS + 1 }, (_, row) => point(1, row, 0))
  for (const side of [-1, 1]) {
    const grid = midrib.map((centre, row) => [centre, ...Array.from({ length: COLS }, (_, c) => point(side, row, c + 1))])
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const [a, b, d, e] = [grid[r][c], grid[r][c + 1], grid[r + 1][c], grid[r + 1][c + 1]]
      if (side > 0) index.push(a, d, b, b, d, e)
      else index.push(a, b, d, b, e, d)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

const GREEN = new THREE.Color('#6f8a45'), WOODY = new THREE.Color('#6d6238')
function tube(curve, segments, radius, colours, sides = 6) {
  const geometry = new THREE.TubeGeometry(curve, segments, 1, sides)
  const { position, normal } = geometry.attributes
  const color = new Float32Array(position.count * 3), c = new THREE.Color()
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (sides + 1)) / segments
    const r = radius(t)
    position.setXYZ(i, position.getX(i) - normal.getX(i) * (1 - r), position.getY(i) - normal.getY(i) * (1 - r), position.getZ(i) - normal.getZ(i) * (1 - r))
    c.lerpColors(colours[0], colours[1], t).toArray(color, i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
  return geometry
}

function grow() {
  seed = 20
  const leaves = [], stalks = []
  // One leaf: a stalk that leaves the vine and bends, and the blade hanging from its end.
  const leaf = (from, out, reach, age, { size, pitch, roll, yaw }) => {
    const end = from.clone().addScaledVector(out, reach).add(new THREE.Vector3(0, -0.22 * reach, 0))
    const elbow = from.clone().addScaledVector(out, reach * 0.62).add(new THREE.Vector3(0, 0.26 * reach, 0))
    stalks.push(tube(new THREE.QuadraticBezierCurve3(from, elbow, end), 7, (t) => 0.0023 - 0.0007 * t, [GREEN, GREEN], 5))
    const shade = 0.78 + rand() * 0.34, young = Math.max(0, age - 0.72) * 2.6
    leaves.push(blade({
      size, fold: 0.2 + rand() * 0.3, arch: 0.55 + rand() * 0.75, twist: spread(0.45), ripple: 0.008 + rand() * 0.018,
      art: young > 0.25 ? 0 : [0, 0, 0, 0, 3, 3, 3, 1, 1, 2][Math.floor(rand() * 10)], flip: rand() < 0.5 ? -1 : 1,
      tint: [shade * (1 + 0.45 * young + spread(0.06)), shade * (1 + 0.3 * young), shade * (1 - 0.15 * young + spread(0.08))],
    }).rotateX(-pitch).rotateZ(roll).rotateY(yaw).translate(end.x, end.y, end.z))
  }
  for (const [i, length] of [0.51, 0.88, 1.39, 0.72, 1.12].entries()) {
    const x = (i - 2) * 0.087
    const nodes = [[0, 0.13, 0], [x * 0.6, 0.21, 0.082], [x, 0.1, 0.191]]
    for (let j = 0; j <= length * 10; j++) {
      nodes.push([x + Math.sin(i * 4 + j * 0.8) * 0.047, -j * 0.1, 0.205 + 0.028 * Math.cos(j + i)])
    }
    const vine = new THREE.CatmullRomCurve3(nodes.map((p) => new THREE.Vector3(...p)))
    const count = Math.round(vine.getLength() / 0.098)
    // the vine thickens at each node, where a leaf grows
    stalks.push(tube(vine, count * 5, (t) => (0.0033 - 0.0015 * t) * (1 + 0.35 * Math.exp(-(((t * count + 0.5) % 1 - 0.5) ** 2) / 0.012)), [WOODY, GREEN]))
    for (let j = 1; j <= count; j++) {
      const t = j / count, side = (j + i) % 2 ? 1 : -1
      const out = new THREE.Vector3(side * (0.75 + rand() * 0.35), 0.3 + rand() * 0.35, 0.35 + rand() * 0.6).normalize()
      const size = (0.128 - 0.056 * t ** 1.5) * (0.88 + rand() * 0.24)
      leaf(vine.getPointAt(Math.min(t, 0.995)), out, size * (0.36 + rand() * 0.28), t, {
        size, pitch: 0.2 + rand() * 0.45, roll: side * (0.12 + rand() * 0.5), yaw: side * 0.3 + spread(0.5),
      })
    }
  }
  // the crown, over the rim of the pot
  for (let j = 0; j < 10; j++) {
    const a = -0.35 + (j / 9) * (Math.PI + 0.7) + spread(0.14)
    const out = new THREE.Vector3(Math.cos(a), 0.75 + rand() * 0.7, Math.sin(a) * 0.9).normalize()
    leaf(new THREE.Vector3(Math.cos(a) * 0.045, 0.14, Math.sin(a) * 0.045), out, 0.09 + rand() * 0.07, 0.3, {
      size: 0.1 + rand() * 0.035, pitch: 0.55 + rand() * 0.5, roll: 0, yaw: Math.PI / 2 - a + spread(0.3),
    })
  }
  return [mergeGeometries(leaves), mergeGeometries(stalks)]
}

export function Pothos(props) {
  const [leaves, stalks, blades] = useMemo(() => {
    const { map, relief } = surfaceMaps('pothos')
    const material = new THREE.MeshStandardMaterial({ map, normalMap: relief, roughness: 1, vertexColors: true, side: THREE.DoubleSide })
    Object.assign(material.defines, { OFFICE_RELIEF: '', OFFICE_LEAF: '', OFFICE_UNDERSIDE: '' })
    return [...grow(), material]
  }, [])
  return (
    <group {...props}>
      <Cyl r={0.074} rTop={0.098} h={0.141} color="#aa5939" position-y={0.071} />
      <Cyl r={0.105} h={0.025} color="#aa5939" position-y={0.134} />
      <mesh geometry={leaves} material={blades} receiveShadow castShadow />
      <mesh geometry={stalks} receiveShadow castShadow>
        <meshStandardMaterial vertexColors roughness={0.55} />
      </mesh>
    </group>
  )
}
