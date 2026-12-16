import React from 'react'
import * as THREE from 'three'
import { canvasMap } from './sideboardFinish'

const knit = canvasMap(128, 128, g => {
  g.fillStyle = '#8c371f'
  g.fillRect(0, 0, 128, 128)
  g.lineCap = 'round'
  for (let i = 0; i < 8; i++) for (let j = -1; j <= 8; j++) {
    for (const side of [-1, 1]) {
      const x = i * 16 + 8, y = j * 16
      g.beginPath()
      g.moveTo(x + side, y + 9)
      g.quadraticCurveTo(x + 6 * side, y + 3, x + 4 * side, y - 6)
      g.strokeStyle = '#d16b40'
      g.lineWidth = 6
      g.stroke()
      g.strokeStyle = '#f59a67'
      g.lineWidth = 2
      g.stroke()
    }
  }
})
knit.wrapS = knit.wrapT = THREE.RepeatWrapping
knit.repeat.set(3, 8)

// Cross-section from the free hem up around the padded arm and onto the seat.
// Carry the folds around each bend along the local normal of that section.
const section = new THREE.CatmullRomCurve3([
  [-0.466, 0.218], [-0.45, 0.39], [-0.451, 0.59], [-0.437, 0.651],
  [-0.402, 0.677], [-0.331, 0.676], [-0.299, 0.646], [-0.284, 0.584],
  [-0.247, 0.565], [-0.19, 0.573], [-0.138, 0.567],
].map(([x, y]) => new THREE.Vector3(x, y, 0)))
const cloth = new THREE.PlaneGeometry(1, 1, 48, 64)
const { position, uv } = cloth.attributes
for (let row = 0; row <= 64; row++) {
  const v = row / 64
  const p = section.getPointAt(v)
  const tangent = section.getTangentAt(v)
  for (let col = 0; col <= 48; col++) {
    const u = col / 48
    const z = 0.094 + (u - 0.5) * 0.346 + 0.019 * Math.sin(5 * v + u)
    const ridge = 0.5 + 0.5 * Math.sin(23 * u + 1.5 * Math.cos(4 * v + 3 * u))
    const edge = Math.min(1, 11 * u, 11 * (1 - u))
    const fold = (0.035 * ridge ** 2 + 0.005 * Math.sin(37 * u - 9 * v)) * (1 - v * 0.47) * edge
    const slope = 0.085 * ((1 - z / 0.344) / 2) ** 3 * Math.max(0, (p.y - 0.565) / 0.11)
    const hem = (0.039 * Math.cos(6 * u) + 0.012 * ridge) * (1 - v) ** 5
    const tuck = (1 - edge) * Math.min(0.012, Math.max(0, p.y - 0.645))
    position.setXYZ(row * 49 + col, p.x - tangent.y * fold, p.y + tangent.x * fold + slope + hem - tuck, z)
    uv.setXY(row * 49 + col, u, v)
  }
}
cloth.computeVertexNormals()

export function Throw() {
  return (
    <mesh geometry={cloth} castShadow receiveShadow>
      <meshPhysicalMaterial map={knit} bumpMap={knit} bumpScale={0.002} roughness={0.95}
        sheen={0.46} sheenColor="#ffd4ac" sheenRoughness={0.76} side={THREE.DoubleSide} />
    </mesh>
  )
}
