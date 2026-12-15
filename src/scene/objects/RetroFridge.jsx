import React from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Morph } from '../primitives'
import { LAYOUT } from '../layout'
import { canvasMap } from './sideboardFinish'

// A static reflection of the room's broad warm ceiling, window lights and
// dark wood below the horizon. No second render of the room on each frame.
const reflections = canvasMap(512, 256, g => {
  const room = g.createLinearGradient(0, 0, 0, 256)
  room.addColorStop(0, '#f3eddb')
  room.addColorStop(0.31, '#9a938a')
  room.addColorStop(0.43, '#393b37')
  room.addColorStop(0.52, '#181918')
  room.addColorStop(0.56, '#684832')
  room.addColorStop(0.63, '#262524')
  room.addColorStop(1, '#aa9471')
  g.fillStyle = room
  g.fillRect(0, 0, 512, 256)
  g.fillStyle = '#fff9ed'
  for (const x of [27, 286, 421]) {
    g.fillRect(x, 69, 26, 75)
    g.fillRect(x + 30, 69, 19, 75)
    g.fillRect(x + 53, 69, 5, 75)
    g.fillStyle = '#2e2925'
    g.fillRect(x, 111, 58, 4)
    g.fillStyle = '#fff9ed'
  }
  g.fillRect(130, 32, 123, 13)
  g.fillRect(215, 88, 9, 82)
  g.fillRect(371, 53, 22, 92)
})
reflections.mapping = THREE.EquirectangularReflectionMapping

const enamel = new THREE.MeshPhysicalMaterial({
  color: '#8dd7b9', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.11,
  envMap: reflections, envMapIntensity: 1.12,
})
const chrome = new THREE.MeshStandardMaterial({
  color: '#f6f6f4', metalness: 0.95, roughness: 0.12,
  envMap: reflections, envMapIntensity: 1.34,
})
const rubber = new THREE.MeshStandardMaterial({ color: '#232627', roughness: 0.82 })

// Loft the cabinet and the two doors from rounded cross sections, in metres.
// The shoulders roll into the sides more gradually than the edges at the seal.
// Each profile row gives depth, inset and the angle of its normal from the side.
function shell(bottom, top, lowerRadius, upperRadius, profile, steps = 6) {
  const positions = [], normals = [], indices = []
  const count = 4 * (steps + 1)
  for (const [z, inset, angle] of profile) {
    const start = positions.length / 3
    const tilt = THREE.MathUtils.degToRad(angle)
    for (let corner = 0; corner < 4; corner++) {
      const upper = corner < 2
      const outer = upper ? upperRadius : lowerRadius
      const vertical = inset * Math.min(1, outer / 0.08)
      const radius = Math.max(0.005, outer - vertical * 0.68)
      const cx = (corner === 0 || corner === 3 ? 1 : -1) * (0.35 - inset - radius)
      const cy = upper ? top - vertical - radius : bottom + vertical + radius
      for (let i = 0; i <= steps; i++) {
        const t = (corner + i / steps) * Math.PI / 2
        const dx = Math.cos(t), dy = Math.sin(t)
        positions.push(cx + radius * dx, cy + radius * dy, z)
        normals.push(dx * Math.cos(tilt), dy * Math.cos(tilt), Math.sin(tilt))
        if (!start) continue
        const a = start + corner * (steps + 1) + i
        const b = start + (a - start + 1) % count
        indices.push(a - count, b - count, a, a, b - count, b)
      }
    }
  }
  for (let i = 1; i < count - 1; i++) {
    const last = positions.length / 3 - count
    indices.push(0, i + 1, i, last, last + i, last + i + 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setIndex(indices)
  return geo
}

const door = [
  [0.214, 0.01, -90], [0.217, 0.004, -45], [0.224, 0.001, 0],
  [0.24, 0.001, 0], [0.26, 0.004, 18], [0.279, 0.013, 36],
  [0.293, 0.026, 54], [0.302, 0.043, 69], [0.308, 0.067, 82],
  [0.31, 0.1, 90],
]
const paint = [
  shell(0.076, 1.6, 0.079, 0.106, [
    [-0.31, 0.061, -90], [-0.305, 0.037, -67], [-0.292, 0.018, -45],
    [-0.273, 0.005, -22], [-0.249, 0, 0], [0.189, 0, 0],
    [0.197, 0.003, 45], [0.2, 0.011, 90],
  ]),
  shell(0.076, 1.068, 0.079, 0.035, door),
  shell(1.085, 1.6, 0.035, 0.106, door),
]
const seals = [
  shell(0.076, 1.6, 0.079, 0.106, [[0.198, 0.012, 0], [0.218, 0.012, 0]], 4),
  shell(1.063, 1.09, 0.006, 0.006, [[0.214, 0.016, 0], [0.266, 0.016, 0], [0.269, 0.019, 90]], 2),
  new THREE.BoxGeometry(0.58, 0.046, 0.48).translate(0, 0.071, -0.025),
]
const trim = []

function stud(x, y, z, radius, height) {
  return new THREE.CylinderGeometry(radius, radius, height, 20).rotateX(Math.PI / 2).translate(x, y, z)
}

for (const [y, length] of [[0.815, 0.32], [1.312, 0.226]]) {
  const arc = new THREE.CatmullRomCurve3([
    [-1, 0.317], [-0.91, 0.351], [-0.68, 0.367], [0, 0.373],
    [0.68, 0.367], [0.91, 0.351], [1, 0.317],
  ].map(([v, z]) => new THREE.Vector3(0.237, y + v * length / 2, z)))
  trim.push(new THREE.TubeGeometry(arc, 14, 0.018, 12))
  for (const s of [-1, 1]) {
    const mount = y + s * length / 2
    seals.push(stud(0.237, mount, 0.31, 0.031, 0.006))
    trim.push(stud(0.237, mount, 0.316, 0.028, 0.008))
    trim.push(new THREE.CylinderGeometry(0.018, 0.028, 0.009, 20)
      .rotateX(Math.PI / 2).translate(0.237, mount, 0.324))
  }
}

// Hinge barrels on the edge opposite the handles, with a rubber break.
for (const y of [0.204, 0.968, 1.183, 1.465]) {
  seals.push(new THREE.CylinderGeometry(0.015, 0.015, 0.078, 8, 1, true).translate(-0.35, y, 0.209))
  for (const s of [-1, 1]) {
    trim.push(new THREE.CylinderGeometry(0.016, 0.016, 0.036, 8).translate(-0.35, y + s * 0.021, 0.209))
  }
}

for (const x of [-0.267, 0.267]) {
  for (const z of [-0.226, 0.218]) {
    trim.push(new THREE.CylinderGeometry(0.038, 0.03, 0.061, 12).translate(x, 0.048, z))
    seals.push(new THREE.CylinderGeometry(0.031, 0.033, 0.021, 12).translate(x, 0.0105, z))
  }
}

const crest = canvasMap(512, 160, g => {
  g.fillStyle = '#18483f'
  g.fillRect(0, 0, 512, 160)
  g.fillStyle = '#fff7df'
  g.textAlign = 'center'
  g.font = 'italic bold 96px Georgia, serif'
  g.fillText('Dellanio', 256, 106)
  g.fillRect(140, 122, 232, 3)
})
trim.push(stud(0, 0, 0.315, 0.11, 0.013).scale(1, 0.335, 1).translate(0, 1.48, 0))
const badge = new THREE.CircleGeometry(1, 40).scale(0.103, 0.031, 1).translate(0, 1.48, 0.322)

// Batch static parts once by finish. Only the enamel, rubber, chrome and
// printed inset need separate draws, including the feet and hinge details.
function batch(parts) {
  return mergeGeometries(parts.map(g => {
    g.deleteAttribute('uv')
    return g
  }))
}
const body = batch(paint)
const gasket = batch(seals)
const hardware = batch(trim)

export function RetroFridge() {
  return (
    <Morph phase="day" delay={0.02} {...LAYOUT.retroFridge}>
      <group name="RetroFridge">
        <mesh geometry={body} material={enamel} castShadow receiveShadow />
        <mesh geometry={gasket} material={rubber} castShadow receiveShadow />
        <mesh geometry={hardware} material={chrome} castShadow receiveShadow />
        <mesh geometry={badge} castShadow receiveShadow>
          <meshStandardMaterial map={crest} roughness={0.3} metalness={0.22} />
        </mesh>
      </group>
    </Morph>
  )
}
