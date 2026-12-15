import React from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LAYOUT } from '../layout'
import { canvasMap, reflections } from './sideboardFinish'

// Model in millimetres, compensating for the desk's non-uniform scale.
const scale = LAYOUT.desk.scale.map((s) => 0.001 / s)
const finish = { envMap: reflections, envMapIntensity: 1.65 }

// A seamless diamond weave on an open, tapered wall. The mipmaps average
// the fine wires in the room view without adding thousands of thin triangles.
const weave = canvasMap(128, 128, (g) => {
  const stroke = (color, width, offset) => {
    g.strokeStyle = color
    g.lineWidth = width
    g.beginPath()
    for (let x = -128; x <= 128; x += 128) {
      g.moveTo(x - 32, offset - 32)
      g.lineTo(x + 160, offset + 160)
      g.moveTo(x - 32, offset + 160)
      g.lineTo(x + 160, offset - 32)
    }
    g.stroke()
  }
  stroke('#15191e', 16, 0)
  stroke('#464d56', 12, -1)
  stroke('#89909b', 4, -5)
})
weave.wrapS = weave.wrapT = THREE.RepeatWrapping
weave.repeat.set(28, 10)

const contact = canvasMap(128, 128, (g) => {
  const gradient = g.createRadialGradient(64, 64, 36, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(24,11,4,0.9)')
  gradient.addColorStop(0.48, 'rgba(24,11,4,0.48)')
  gradient.addColorStop(1, 'rgba(24,11,4,0)')
  g.fillStyle = gradient
  g.fillRect(0, 0, 128, 128)
})

function turned(profile, segments = 64) {
  return new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments)
}

// Rolled lip and weighted base with a recessed floor.
const rim = turned([[41.5, 89], [43.8, 89], [44.7, 89.6], [45, 91], [45, 94],
  [44.6, 95.2], [43.6, 96], [42, 96], [41, 95.5], [40.6, 94.3], [40.6, 90], [41.5, 89]])
const base = turned([[0, 0], [35, 0], [36.5, 0.7], [37.6, 2.2], [38.4, 10],
  [38.1, 11.4], [37, 12], [35.6, 11.8], [34.8, 10.4], [34, 7], [33, 6], [0, 6]])
const frame = mergeGeometries([base, rim])

// Three sharpened coloured pencils, a reversed HB with an eraser and a pen.
// Each axis runs from a point on the floor towards the inside of the lip.
const stationery = [
  { color: '#ec4432', foot: [-14, -7], lean: [-0.23, -0.03], length: 176 },
  { color: '#2467cb', foot: [-9, 8], lean: [-0.08, 0.27], length: 155 },
  { color: '#009774', foot: [7, -14], lean: [0.085, -0.21], length: 181 },
  { color: '#ffb10d', foot: [16, 3], lean: [0.20, 0.09], length: 165, eraser: true },
  { color: '#1e2534', foot: [-1, 16], lean: [0.075, 0.21], length: 142, pen: true },
]

// Intersect the round sharpener cut with the six faces. The painted shaft
// and the bare cedar meet along the same scalloped edge.
function pencil(length, reversed) {
  const end = reversed ? 12 : 0
  const height = length - end - 18
  const shaft = new THREE.CylinderGeometry(4.7, 4.7, height, 24).translate(0, end + height / 2, 0)
  const wood = new THREE.CylinderGeometry(1.15, 4.7, 14, 24, 1, true).translate(0, length - 11, 0)
  const lead = new THREE.CylinderGeometry(0.17, 1.15, 4, 24).translate(0, length - 2, 0)
  const p = shaft.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    if (x === 0 && z === 0) continue
    const angle = Math.atan2(x, z)
    const face = (Math.floor(angle * 3 / Math.PI) + 0.5) * Math.PI / 3
    const ratio = Math.cos(Math.PI / 6) / Math.cos(angle - face)
    const y = p.getY(i) > end + 1 ? length - 18 + (1 - ratio) * 4.7 * 14 / (4.7 - 1.15) : end
    p.setXYZ(i, x * ratio, y, z * ratio)
    if (i <= 24) wood.attributes.position.setXYZ(i + 25, x * ratio, y, z * ratio)
  }
  const facets = shaft.toNonIndexed()
  facets.computeVertexNormals()
  const parts = [facets, wood, lead]
  if (reversed) for (const g of parts) g.rotateX(Math.PI).translate(0, length, 0)
  return parts
}

function makeTools() {
  const paint = [], metal = []
  for (const { color, foot, lean, length, eraser, pen } of stationery) {
    const axis = new THREE.Vector3(lean[0], 1, lean[1]).normalize()
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis)
    function piece(geometry, tint, metallic = false) {
      const geo = geometry.index ? geometry.toNonIndexed() : geometry
      geo.applyQuaternion(rotation).translate(foot[0], 6, foot[1])
      const pos = geo.attributes.position
      const rgb = new THREE.Color(tint)
      const colors = []
      for (let i = 0; i < pos.count; i++) {
        const occlusion = 0.16 + 0.84 * THREE.MathUtils.smoothstep(pos.getY(i), 8, 109)
        colors.push(rgb.r * occlusion, rgb.g * occlusion, rgb.b * occlusion)
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      const batch = metallic ? metal : paint
      batch.push(geo)
    }
    function cylinder(r, top, start, end, tint, metallic = false) {
      const geo = new THREE.CylinderGeometry(top, r, end - start, 20)
      piece(geo.translate(0, (start + end) / 2, 0), tint, metallic)
    }
    if (pen) {
      cylinder(4.6, 4.6, 0, length, color)
      cylinder(5.2, 5.2, length - 49, length, '#343d4d')
      cylinder(5.4, 5.4, length - 49, length - 47, '#e9e6dd', true)
      cylinder(5.2, 4.8, length, length + 2, '#e9e6dd', true)
      piece(new THREE.BoxGeometry(3, 37, 1.45).translate(0, length - 17, 5.7), '#e9e6dd', true)
      piece(new THREE.SphereGeometry(1.65, 12, 8).translate(0, length - 35, 5.8), '#e9e6dd', true)
      continue
    }
    const [shaft, wood, lead] = pencil(length, eraser)
    piece(shaft, color)
    piece(wood, '#f2c27f')
    piece(lead, '#28272b')
    if (eraser) {
      const ferrule = length - 12
      cylinder(4.8, 4.8, ferrule, ferrule + 11, '#d8d8cf', true)
      for (const h of [1, 3, 8, 10]) cylinder(5.15, 5.15, ferrule + h - 0.45, ferrule + h + 0.45, '#f9f5e6', true)
      piece(turned([[4.4, -1], [4.4, 6], [4, 6.8], [0, 6.8]], 20).translate(0, length, 0), '#ed7872')
    }
  }
  return [mergeGeometries(paint), mergeGeometries(metal)]
}
const [tools, trim] = makeTools()

export function PencilCup(props) {
  return (
    <group {...props} scale={scale} userData={{ noMerge: true }}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.25, 0]} raycast={() => null}>
        <planeGeometry args={[104, 104]} />
        <meshBasicMaterial map={contact} transparent depthWrite={false} />
      </mesh>
      <mesh geometry={frame} castShadow receiveShadow>
        <meshStandardMaterial {...finish} color="#4c535c" roughness={0.29} metalness={0.49} />
      </mesh>
      <mesh position={[0, 50, 0]} receiveShadow>
        <cylinderGeometry args={[42.7, 37, 82, 64, 1, true]} />
        <meshStandardMaterial {...finish} map={weave} transparent depthWrite={false} side={THREE.DoubleSide} roughness={0.46} metalness={0.33} />
      </mesh>
      <group rotation-y={-0.94}>
        <mesh geometry={tools} castShadow receiveShadow>
          <meshStandardMaterial {...finish} vertexColors roughness={0.49} />
        </mesh>
        <mesh geometry={trim} castShadow receiveShadow>
          <meshStandardMaterial {...finish} envMapIntensity={2.6} vertexColors roughness={0.25} metalness={0.67} />
        </mesh>
      </group>
    </group>
  )
}
