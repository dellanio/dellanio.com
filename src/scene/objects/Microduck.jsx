import React from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { canvasMap, reflections } from './sideboardFinish'

// Original display model based on the blue Microduck at
// https://www.pollen-robotics.com/microduck/ (local +Z faces the room).
// Build the stationary assembly once in millimetres, batching by finish.
const shell = { color: '#92eaff', roughness: 0.35 }
const orange = { color: '#ff5b16', roughness: 0.34 }
const gold = { color: '#ffb416', roughness: 0.35 }
const face = { color: '#c8c8c5', roughness: 0.53 }
const motor = { color: '#404146', roughness: 0.4 }
const black = { color: '#111219', roughness: 0.49 }
const alloy = { color: '#d2cebf', metalness: 0.64, roughness: 0.31 }
const lens = { color: '#071127', metalness: 0.34, roughness: 0.11 }
const glint = { color: '#dcf5ff', emissive: '#bbdeff', emissiveIntensity: 0.9 }
const side = [0, 0, Math.PI / 2]
const front = [Math.PI / 2, 0, 0]

// Soft occlusion under the overhanging rim and the protruding camera.
const fascia = {
  color: '#d6d6d1', roughness: 0.56,
  map: canvasMap(512, 256, (g) => {
    g.setTransform(4, 0, 0, -4, 256, 256)
    g.fillStyle = '#777572'
    g.fillRect(-64, 0, 128, 64)
    for (let i = 0; i < 20; i++) {
      g.beginPath()
      g.moveTo(-59 + i, i * 0.35)
      g.bezierCurveTo(-59 + i, 50 - i, -41 + i, 62 - i, 0, 62 - i)
      g.bezierCurveTo(41 - i, 62 - i, 59 - i, 50 - i, 59 - i, i * 0.35)
      g.fillStyle = 'rgba(255,255,255,0.15)'
      g.fill()
    }
    const shade = g.createRadialGradient(1, 29, 18, 2, 28, 29)
    shade.addColorStop(0, 'rgba(32,19,8,0.52)')
    shade.addColorStop(1, 'rgba(32,19,8,0)')
    g.fillStyle = shade
    g.fillRect(-64, 0, 128, 64)
  }),
}

function assemble() {
  const batches = new Map()
  const pose = new THREE.Matrix4()
  function part(material, geometry, position, rotation = [0, 0, 0]) {
    geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)).setPosition(...position))
    geometry.applyMatrix4(pose)
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material).push(geometry.index ? geometry.toNonIndexed() : geometry)
  }
  const box = (m, size, at, radius = 1, rot) =>
    part(m, new RoundedBoxGeometry(...size, radius > 4 ? 3 : 1, radius), at, rot)
  const cylinder = (m, r, length, at, rot = side, n = 20) =>
    part(m, new THREE.CylinderGeometry(r, r, length, n), at, rot)
  const wire = (points) => part(black, new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 16, 1.25, 6,
  ), [0, 0, 0])

  // Stamped brackets in the local z,y plane.
  function plate(m, x, outline, thickness = 3, bevel = 1) {
    const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(-z, y)))
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: thickness, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2,
    })
    part(m, g, [x - thickness / 2, 0, 0], [0, Math.PI / 2, 0])
  }
  function hub(m, x, y, z, s, r = 10) {
    cylinder(m, r, 4, [x, y, z])
    for (const [dy, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      cylinder(black, 1.6, 1.5, [x + s * 2.2, y + dy * r * 0.66, z + dz * r * 0.66], side, 8)
    }
  }

  // Rubber soles, orange ankle forks, servo boots and folded knee covers.
  for (const s of [-1, 1]) {
    const x = 48 * s
    box(gold, [48, 14, 63], [x, 7, 6], 6)
    box(orange, [47, 7, 62], [x, 16, 6], 3)
    for (const d of [-1, 1]) {
      const a = x + d * 20
      plate(orange, a, [[-23, 17], [-14, 28], [-8, 35], [4, 35], [16, 20], [32, 17]])
      if (d === s) hub(orange, a + d, 29, -2, d)
      else {
        cylinder(alloy, 9, 6, [a, 29, -2])
        cylinder(motor, 6.3, 7, [a, 29, -2])
      }
    }
    box(motor, [31, 45, 29], [x, 44, -8], 2.5, [-0.39, 0, 0])
    box(black, [32, 5, 30], [x, 51, -11], 1, [-0.39, 0, 0])
    box(face, [9, 7, 3], [x, 47, 7], 0.6, [-0.39, 0, 0])
    wire([[x, 46, 8], [x + 3, 52, 12], [x, 73, -5], [x, 79, -20]])
    for (const d of [-1, 1]) {
      box(alloy, [4, 38, 14], [x + d * 16, 64, -17], 1.8, [-0.42, 0, 0])
    }
    cylinder(motor, 15, 44, [x, 79, -23])
    box(motor, [32, 50, 30], [x, 97, -10], 3, [0.64, 0, 0])
    cylinder(black, 16, 51, [x, 115, 6])
    plate(shell, s * 74, [[-33, 75], [-29, 70], [-21, 69], [-16, 72], [13, 108],
      [15, 115], [12, 122], [6, 125], [-32, 112], [-39, 107], [-40, 98]], 4, 2.6)
    for (const [y, z] of [[80, -23], [114, 4]]) {
      cylinder(alloy, 3.2, 2, [s * 78.5, y, z])
      cylinder(motor, 1.45, 2.5, [s * 78.6, y, z], side, 6)
    }
    box(black, [32, 41, 36], [s * 19, 115, 1], 3)
    cylinder(alloy, 11, 6, [s * 20, 119, 21], front)
    box(alloy, [33, 17, 14], [s * 34, 119, 21], 4)
    for (const a of [20, 44]) cylinder(motor, 1.85, 2, [s * a, 119, 28], front, 8)
  }

  // Two-piece battery housing, paired neck actuators and looped signal leads.
  box(black, [77, 10, 50], [0, 137, -1], 4)
  for (const s of [-1, 1]) {
    box(shell, [45, 47, 66], [s * 22.8, 163, -6], 10)
    hub(shell, s * 19, 185, 16, s, 11)
    box(shell, [5, 20, 22], [s * 19, 178, 16], 2)
  }
  box(shell, [29, 46, 65.5], [0, 163, -6], 8)
  box(motor, [0.6, 39, 0.5], [0, 163, 26.6], 0.2)
  box(black, [35, 10, 36], [0, 185, 14], 4)
  for (const y of [203, 240]) {
    box(motor, [32, 37, 29], [0, y, 16], 3)
    box(black, [33, 4, 30], [0, y + 16, 16], 1)
    box(face, [10, 8, 3], [-7, y, 31], 0.8)
    for (const dx of [-3, 0, 3]) box(alloy, [1, 4, 1], [-7 + dx, y, 32.5], 0.3)
    for (const dy of [5, 8]) box(black, [10, 1.2, 1], [7, y + dy, 30.5], 0.3)
    for (const s of [-1, 1]) {
      box(alloy, [3, 10, 20], [s * 16, y + 16, 16], 1)
      for (const d of [-1, 1]) cylinder(black, 1.5, 2, [s * 18, y + 16, 16 + d * 6], side, 8)
    }
    wire([[-7, y, 32], [-17, y - 1, 38], [-23, y + 12, 31], [-14, y + 24, 14]])
    wire([[-4, y, 32], [-15, y + 2, 40], [-19, y + 13, 35], [-11, y + 25, 18]])
  }
  for (const s of [-1, 1]) {
    hub(alloy, s * 18, 252, 16, s, 11)
    box(alloy, [4, 18, 22], [s * 18, 261, 16], 2)
  }

  // The head tips inquisitively around the neck bearing. A rolled arch
  // extends in front of the recessed camera plate and tapers at the back.
  pose.makeRotationFromEuler(new THREE.Euler(0.05, 0.05, -0.23, 'YXZ')).setPosition(0, 279, 16)
  const arch = new THREE.Shape()
  arch.moveTo(-61, 0)
  arch.bezierCurveTo(-61, 52, -42, 64, 0, 64)
  arch.bezierCurveTo(42, 64, 61, 52, 61, 0)
  const lip = arch.clone()
  arch.closePath()
  const cover = new THREE.ExtrudeGeometry(arch, {
    depth: 85, steps: 8, bevelThickness: 3, bevelSize: 3, bevelSegments: 4, curveSegments: 20,
  })
  const p = cover.attributes.position
  for (let i = 0; i < p.count; i++) {
    const rear = Math.max(0, 1 - p.getZ(i) / 65)
    p.setY(i, p.getY(i) * (1 - 0.25 * rear ** 3))
  }
  part(shell, toCreasedNormals(cover), [0, 0, -43])
  const panel = new THREE.ShapeGeometry(arch, 20)
  const { position, uv } = panel.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / 128, position.getY(i) / 64)
  }
  part(fascia, panel, [0, 0, 45.5])
  lip.lineTo(59, 0)
  lip.bezierCurveTo(59, 49.5, 40, 61.5, 0, 61.5)
  lip.bezierCurveTo(-40, 61.5, -59, 49.5, -59, 0)
  lip.closePath()
  const rim = new THREE.ExtrudeGeometry(lip, {
    depth: 13, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2, curveSegments: 18,
  })
  part(shell, toCreasedNormals(rim), [0, 0, 42])

  // Fixed upper bill and pivoting lower jaw separated by a narrow dark line.
  box(orange, [128, 7, 103], [0, -2.5, 5], 3)
  box(black, [124, 2.5, 97], [0, -6.5, 6], 1)
  box(orange, [128, 10, 102], [0, -12, 5], 3.5, [0.012, 0, 0])
  for (const s of [-1, 1]) {
    plate(orange, s * 63, [[-44, -11], [-36, 13], [-21, 13], [-15, -6], [18, -9], [18, -13]])
    hub(orange, s * 64, 10, -28, s)
    cylinder(black, 2.6, 2, [s * 66, 10, -28])
  }
  box(motor, [48, 11, 46], [0, -18, 0], 4)
  box(black, [14, 7.5, 4], [31, 27, 46], 2)

  // Anodised camera bezel, black barrel, recessed glass and tiny catchlights.
  cylinder(gold, 20, 11, [0, 30, 50.5], front, 48)
  cylinder(gold, 18.5, 3, [0, 30, 56], front, 48)
  part(gold, new THREE.TorusGeometry(18.3, 1.65, 8, 48), [0, 30, 56])
  cylinder(black, 10.8, 2, [0, 30, 57], front, 40)
  part(motor, new THREE.TorusGeometry(8.75, 1, 8, 36), [0, 30, 58.2])
  part(lens, new THREE.SphereGeometry(8, 24, 12).scale(1, 1, 0.46), [0, 30, 58])
  part(glint, new THREE.SphereGeometry(1.25, 10, 6), [-3, 33, 61])
  part(glint, new THREE.SphereGeometry(0.55, 8, 5), [-0.8, 34.2, 61.2])

  return Array.from(batches, ([finish, parts]) => ({ finish, geometry: mergeGeometries(parts) }))
}

const pieces = assemble()
const shadow = canvasMap(128, 128, (g) => {
  for (let n = 0; n < 18; n++) {
    g.fillStyle = 'rgba(0,0,0,0.067)'
    g.beginPath()
    g.roundRect(6 + n, 6 + n, 116 - 2 * n, 116 - 2 * n, 26)
    g.fill()
  }
})

export function Microduck(props) {
  return (
    <group {...props} scale={0.001}>
      {pieces.map(({ geometry, finish }) => (
        <mesh key={finish.color} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial {...finish} envMap={reflections} envMapIntensity={2} />
        </mesh>
      ))}
      {[-48, 48].map((x) => (
        <mesh key={x} position={[x, 0.28, 6]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[78, 96]} />
          <meshBasicMaterial map={shadow} transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
