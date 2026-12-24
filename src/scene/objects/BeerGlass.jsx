import React from 'react'
import * as THREE from 'three'
import { canvasMap } from './sideboardFinish'
import { seeThrough, solidGlass, wallGlass } from '../render/glass'

// Copo americano. Profile coordinates in mm, from the foot up to the
// rolled lip, then down the inside of the glass to its heavy base.
const segments = 60
function lathe(profile, deform) {
  const mesh = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments)
  const { position } = mesh.attributes
  for (let i = 0; i < position.count; i++) {
    const a = 2 * Math.PI * Math.floor(i / profile.length) / segments
    const [r, h] = deform(profile[i % profile.length], a)
    position.setXYZ(i, Math.sin(a) * r, h, Math.cos(a) * r)
  }
  mesh.computeVertexNormals()
  // every meridian ends on the axis with a normal of its own: there they all point the same way
  for (let i = 0; i < position.count; i++) {
    if (profile[i % profile.length][0] === 0) mesh.attributes.normal.setXYZ(i, 0, Math.sign(mesh.attributes.normal.getY(i)) || 1, 0)
  }
  // The lathe splits UVs at the first meridian. Smooth its reflections.
  const { normal } = mesh.attributes
  for (let i = 0; i < profile.length; i++) {
    const j = segments * profile.length + i
    const n = new THREE.Vector3().fromBufferAttribute(normal, i)
      .add(new THREE.Vector3().fromBufferAttribute(normal, j)).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
    normal.setXYZ(j, n.x, n.y, n.z)
  }
  return mesh.scale(0.001, 0.001, 0.001)
}

const shell = lathe([
  [0, 1.6], [23, 1.6], [25, 0], [27, 0], [28.5, 1.6], [29, 4],
  [29.4, 8], [30, 13, 1], [33.8, 67, 1], [34, 72, 0.7], [34.3, 75],
  [34.7, 76], [34.8, 77], [34.6, 78], [36, 103.5],
  [35.8, 104.6], [34.9, 105], [34, 104.6], [33.7, 103.5],
  [32, 76], [26.2, 11], [24.5, 8.5], [21, 8], [0, 8],
], ([r, h, flute = 0], a) => [r - flute * (0.5 + 0.5 * Math.cos(10 * a)) ** 2, h])
// Lager and froth fill the tapered inside up to their own height, in mm.
const inside = h => 25.25 + 0.088 * Math.min(h, 76) + 0.06 * Math.max(h - 76, 0)
function pour(fill) {
  const level = 105 * fill, top = level + (fill > 0.7 ? 12 : 9)
  const beer = lathe([[0, 8.2], [23, 8.2], [26, 11], [inside(15), 15], [inside(level * 0.55), level * 0.55], [inside(level), level], [0, level]], p => p)
  const foam = lathe([
    [inside(level) - 0.3, level - 0.4], [inside(level), level], [inside(level + 3), level + 3], [inside(top), top],
    [inside(top) - 1.4, top - 1], [24, top - 1.3], [15, top - 0.9], [7, top - 0.7], [0, top - 0.6],
  ], ([r, h], a) => {
    const ripple = 0.68 * Math.sin(5 * a) + 0.43 * Math.cos(11 * a) + 0.32 * Math.sin(19 * a)
    return [r, h + 0.6 * ripple * (r / 34) ** 2]
  })
  return { beer, foam }
}
const full = pour(0.82), half = pour(0.55)

// Bubbles at the surface of the froth, a few millimetres each at the most.
const bubbles = canvasMap(512, 128, g => {
  let seed = 824
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 512, 128)
  for (let i = 0; i < 2600; i++) {
    g.beginPath()
    g.arc(random() * 512, random() * 128, 0.6 + random() ** 3 * 2.8, 0, Math.PI * 2)
    g.fillStyle = 'rgba(126,92,52,0.2)'
    g.fill()
  }
})
// The same glass and liquid as the water in the office (render/glass.js): no light of their own.
const glass = wallGlass({ tint: '#eef3ee', fog: 0.03, roughness: 0.05 })
const lager = solidGlass({ tint: '#eccd8c', beyond: 0.12 })
const froth = new THREE.MeshStandardMaterial({ map: bubbles, color: '#d8c6a4', roughness: 0.92 })
const contact = canvasMap(128, 128, g => {
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'rgba(8,4,2,0.7)')
  fade.addColorStop(0.54, 'rgba(8,4,2,0.55)')
  fade.addColorStop(1, 'rgba(8,4,2,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
})
const shade = new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false })
const footprint = new THREE.PlaneGeometry(0.096, 0.096).rotateX(-Math.PI / 2)

export function BeerGlass({ halfFull = false, ...props }) {
  const { beer, foam } = halfFull ? half : full
  return (
    <group name="BeerGlass" {...props}>
      <mesh geometry={footprint} material={shade} raycast={() => null} />
      <mesh geometry={beer} material={lager} castShadow {...seeThrough} />
      <mesh geometry={foam} material={froth} castShadow receiveShadow />
      <mesh geometry={shell} material={glass} renderOrder={2} />
    </group>
  )
}
