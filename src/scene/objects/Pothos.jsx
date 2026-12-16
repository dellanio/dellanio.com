import React from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Cyl } from '../primitives'

// Cupped heart-shaped leaves with a raised midrib. Batch by foliage colour.
const leaf = new THREE.PlaneGeometry(1, 1, 4, 8)
const pos = leaf.attributes.position
for (let i = 0; i < pos.count; i++) {
  const u = pos.getX(i) * 2
  const v = 0.5 - pos.getY(i)
  const w = Math.sin(Math.PI * v ** 0.69) ** 0.7
  pos.setXYZ(i, u * w * 0.39, -v + 0.26 * Math.abs(u) * w * (1 - v), w * (0.12 - 0.2 * Math.abs(u)) + v * v * 0.31)
}
leaf.computeVertexNormals()
const foliage = [[], [], []]
for (const [i, length] of [0.51, 0.88, 1.39, 0.72, 1.12].entries()) {
  const x = (i - 2) * 0.087
  const nodes = [[0, 0.13, 0], [x * 0.6, 0.21, 0.082], [x, 0.1, 0.191]]
  for (let j = 0; j <= length * 10; j++) {
    nodes.push([x + Math.sin(i * 4 + j * 0.8) * 0.047, -j * 0.1, 0.205 + 0.028 * Math.cos(j + i)])
  }
  const stem = new THREE.CatmullRomCurve3(nodes.map(p => new THREE.Vector3(...p)))
  foliage[0].push(new THREE.TubeGeometry(stem, nodes.length * 3, 0.003, 4))
  for (let j = 0; j < nodes.length - 1; j++) {
    const t = (j + 0.4) / (nodes.length - 1)
    const p = stem.getPoint(t)
    const s = 0.142 - 0.066 * t + 0.018 * Math.sin(8 * j + i)
    const angle = (j % 2 ? 1 : -1) * (0.54 + 0.39 * Math.sin(i + j))
    foliage[(j * 2 + i) % 3].push(leaf.clone().scale(s, s, s)
      .rotateX(j < 2 ? -1.05 : Math.sin(i + j) * 0.44)
      .rotateZ(angle).rotateY(0.75 * Math.sin(j * 3.2 + i)).translate(p.x, p.y, p.z))
  }
}
const vines = foliage.map(parts => mergeGeometries(parts))

export function Pothos(props) {
  return (
    <group {...props}>
      <Cyl r={0.074} rTop={0.098} h={0.141} color="#aa5939" position-y={0.071} />
      <Cyl r={0.105} h={0.025} color="#aa5939" position-y={0.134} />
      {vines.map((geometry, i) => (
        <mesh key={i} geometry={geometry} receiveShadow castShadow>
          <meshStandardMaterial color={['#395d2b', '#588434', '#729444'][i]} roughness={0.63} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}
