import React from 'react'
import * as THREE from 'three'

// In chair space. Flatten the lower seam against the seat and compress
// the rear panel against the tilted backrest, without cutting the front.
const tilt = new THREE.Euler(-0.36, 0.12, -0.084)
const center = new THREE.Vector3(0.071, 0.72, -0.144)
const softMax = (a, b) => (a + b + Math.hypot(a - b, 0.008)) / 2

function stuffedPoint(u, v, side) {
  const dx = 1 - u * u, dy = 1 - v * v
  // The corners draw in at the very tip and flare just outside the filling.
  const tip = (u * v) ** 12
  const x = u * (0.222 - 0.015 * dy - 0.011 * tip)
  const y = v * (0.207 - 0.016 * dx - 0.011 * tip)
  const seam = 0.005 * Math.sin(5 * u + 2 * v) + 0.003 * Math.sin(9 * v - u)
  // Short gathers fan out from the corners and die out towards the centre.
  const fold = (a, b) => {
    const t = Math.abs(a) - 0.74 + 0.12 * (1 - b * b) + 0.04 * a * b
    return Math.exp(-105 * t * t) + 0.58 * Math.exp(-165 * (t + 0.24) ** 2)
  }
  const creases = fold(u, v) * v ** 6 + fold(v, u) * u ** 6
  const loft = (dx * dy) ** 0.43 * (0.121 + 0.006 * v - 0.066 * creases)
  const p = new THREE.Vector3(x, y, seam + side * loft).applyEuler(tilt).add(center)
  p.y = softMax(p.y, 0.549)
  p.z = softMax(p.z, -0.25 - (p.y - 0.66) * Math.tan(0.12))
  return p
}

function sewCushion() {
  const n = 28
  const positions = [], uv = [], indices = [], rim = []
  // Cosine spacing puts more vertices into the tight curves at the seam.
  const coord = i => -Math.cos(Math.PI * i / n)
  for (const side of [1, -1]) {
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const u = coord(i), v = coord(j)
        const a = positions.length / 3, b = a + n + 1
        positions.push(...stuffedPoint(u, v, side).toArray())
        uv.push((u + 1) / 2, (v + 1) / 2)
        if (i === n || j === n) continue
        if (side === 1) indices.push(a, a + 1, b, b, a + 1, b + 1)
        else indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }
  const cloth = new THREE.BufferGeometry()
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  cloth.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  cloth.setIndex(indices)
  cloth.computeVertexNormals()
  for (let i = 0; i < n * 4; i++) {
    const t = coord(i % n)
    const [u, v] = [[t, -1], [1, t], [-t, 1], [-1, -t]][Math.floor(i / n)]
    rim.push(stuffedPoint(u, v, 0))
  }
  const piping = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 112, 0.0032, 5, true)
  return { cloth, piping }
}

const { cloth, piping } = sewCushion()
function weave(file, srgb = false) {
  const t = new THREE.TextureLoader().load('/textures/' + file)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(0.85, 0.8)
  t.anisotropy = 4
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

const moss = new THREE.MeshPhysicalMaterial({
  color: '#3c6957', roughness: 0.91,
  map: weave('boucle_detail.jpg', true), normalMap: weave('boucle_normal.jpg'),
  normalScale: new THREE.Vector2(0.83, 0.83),
  sheen: 0.48, sheenColor: new THREE.Color('#b8bc90'), sheenRoughness: 0.84,
})

export function Cushion() {
  return (
    <group name="Cushion">
      <mesh geometry={cloth} material={moss} castShadow receiveShadow />
      <mesh geometry={piping} castShadow receiveShadow>
        <meshStandardMaterial color="#658168" roughness={0.92} />
      </mesh>
    </group>
  )
}
