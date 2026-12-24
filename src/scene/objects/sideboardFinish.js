import * as THREE from 'three'
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function canvasMap(width, height, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'))
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Glass is flat: this keeps off the slight unevenness shading.js gives plain surfaces.
// In floats because R3F takes any 8-bit texture in a prop for a colour (sRGB), which would tilt it.
export const level = new THREE.DataTexture(new Float32Array([0.5, 0.5, 1, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType)
level.needsUpdate = true

export const rubber = new THREE.MeshStandardMaterial({ color: '#141415', roughness: 0.88 })

// A rectangle with rounded corners, as a shape or as a hole.
export function outline(w, h, r, path = new THREE.Shape(), cy = 0) {
  const x = w / 2 - r, y = h / 2 - r
  path.absarc(x, cy + y, r, 0, Math.PI / 2)
  path.absarc(-x, cy + y, r, Math.PI / 2, Math.PI)
  path.absarc(-x, cy - y, r, Math.PI, 1.5 * Math.PI)
  path.absarc(x, cy - y, r, 1.5 * Math.PI, 2 * Math.PI)
  path.closePath()
  return path
}

// A small machined bevel independent of the much larger corner radius.
export function plate(shape, thickness, bevel = 1) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 2, curveSegments: 6,
  }).translate(0, 0, bevel - thickness / 2)
  return toCreasedNormals(geometry, Math.PI / 3)
}

// Turned on a lathe: [radius, z] pairs from back to front, standing on the z axis.
export function turned(profile, segments = 64, crease = 0.6) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), segments).rotateX(Math.PI / 2)
  return toCreasedNormals(mergeVertices(geometry), crease)
}

// A ring cut with teeth for the fingers to grip, from z = 0 to `depth`.
export function knurled(radius, depth, teeth, tooth = 0.55) {
  const points = []
  for (let i = 0; i < teeth; i++) {
    for (const [at, r] of [[0, radius - tooth], [0.22, radius], [0.62, radius], [0.84, radius - tooth]]) {
      const a = ((i + at) / teeth) * Math.PI * 2
      points.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r))
    }
  }
  return new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth, bevelEnabled: false })
}

// A strip of metal, leather or cable sleeve bent along a curve. `side` gives the
// direction of its width at each point of the curve.
export function strip(curve, width, thickness, segments, side) {
  const position = [], uv = [], index = []
  const across = new THREE.Vector3(), up = new THREE.Vector3()
  for (let i = 0; i <= segments; i++) {
    const p = curve.getPointAt(i / segments), along = curve.getTangentAt(i / segments)
    across.copy(side(along, i / segments)).addScaledVector(along, -across.dot(along)).normalize()
    up.crossVectors(along, across).normalize()
    for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      position.push(...p.clone().addScaledVector(across, (u * width) / 2).addScaledVector(up, (v * thickness) / 2).toArray())
      uv.push((u + 1) / 2, (i / segments) * curve.getLength() / width)
    }
    if (i) for (let k = 0; k < 4; k++) {
      const a = (i - 1) * 4 + k, b = (i - 1) * 4 + ((k + 1) % 4)
      index.push(a, a + 4, b, b, a + 4, b + 4)
    }
  }
  const last = segments * 4
  index.push(0, 1, 2, 0, 2, 3, last, last + 2, last + 1, last, last + 3, last + 2)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  return toCreasedNormals(geometry, 0.9)
}

// Pebbled leather: slope in red and green, roughness in blue (see render/surfaces.js).
export function pebble(size = 256, cells = 22, depth = 1.5) {
  let seed = 4021
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const seeds = Array.from({ length: cells * cells }, () => [random(), random(), 0.75 + random() * 0.5])
  const height = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x / size) * cells, v = (y / size) * cells
    let first = 9, second = 9
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = Math.floor(u) + i, cy = Math.floor(v) + j
      const [sx, sy, big] = seeds[((cy + cells) % cells) * cells + ((cx + cells) % cells)]
      const d = Math.hypot(cx + sx - u, cy + sy - v) / big
      if (d < first) { second = first; first = d } else if (d < second) second = d
    }
    height[y * size + x] = Math.min(1, (second - first) * 2.2) ** 0.6
  }
  const data = new Uint8Array(size * size * 4)
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * depth, dy = (at(x, y + 1) - at(x, y - 1)) * depth
    const z = 1 / Math.hypot(dx, dy, 1)
    data.set([127.5 - 127.5 * dx * z, 127.5 - 127.5 * dy * z, 235 - 70 * at(x, y), 255], (y * size + x) * 4)
  }
  const map = new THREE.DataTexture(data, size, size)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 8
  map.needsUpdate = true
  return map
}
