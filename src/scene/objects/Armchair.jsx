import React from 'react'
import { Throw } from './Throw'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { surfaceMaps, finish } from '../render/surfaces'
import { Cushion } from './Cushion'

// Cloth panels in metres. The broad faces need samples for the stuffing,
// and the small radii need extra samples where the fabric turns the corner.
const panels = [], welts = []
function upholster(size, radius, position, tilt, shape, seams) {
  const half = new THREE.Vector3(...size).multiplyScalar(0.5)
  const core = half.clone().subScalar(radius)
  const min = core.clone().negate()
  const steps = size.map(length => Math.ceil((length - 2 * radius) / 0.055) + 4)
  const panel = new THREE.BoxGeometry(1, 1, 1, ...steps)
  const { position: vertices, uv, normal } = panel.attributes
  const colors = []
  const p = new THREE.Vector3(), delta = new THREE.Vector3()
  for (let i = 0; i < vertices.count; i++) {
    p.fromBufferAttribute(vertices, i)
    for (let axis = 0; axis < 3; axis++) {
      const n = steps[axis]
      const j = Math.round((p.getComponent(axis) + 0.5) * n)
      const edge = Math.min(j, n - j)
      const value = edge < 2
        ? Math.sign(j - n / 2) * (half.getComponent(axis) - radius * edge / 2)
        : core.getComponent(axis) * (2 * (j - 2) / (n - 4) - 1)
      p.setComponent(axis, value)
    }
    delta.copy(p).clamp(min, core)
    p.sub(delta).setLength(radius).add(delta)
    // Use the actual dimensions on each face to keep the weave at one scale.
    const u = normal.getX(i) ? p.z : p.x
    const v = normal.getY(i) ? -p.z : p.y
    uv.setXY(i, u * 2.5, v * 2.5)
    const shade = shape(p)
    colors.push(shade, shade, shade)
    vertices.setXYZ(i, p.x, p.y, p.z)
  }
  // Average normals across the texture seams as well as the curved faces.
  const shell = new THREE.BufferGeometry().setAttribute('position', vertices).setIndex(panel.index)
  const joined = mergeVertices(shell)
  joined.computeVertexNormals()
  for (let i = 0; i < panel.index.count; i++) {
    p.fromBufferAttribute(joined.attributes.normal, joined.index.getX(i))
    normal.setXYZ(panel.index.getX(i), p.x, p.y, p.z)
  }
  panel.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  panels.push(panel.rotateX(tilt).translate(...position))

  // Follow the same deformed surface for the cord around each sewn face.
  for (const side of seams) {
    const points = []
    for (let corner = 0; corner < 4; corner++) {
      const x = corner === 0 || corner === 3 ? core.x : -core.x
      const y = corner < 2 ? core.y : -core.y
      for (let j = 0; j <= 5; j++) {
        const a = (corner + j / 5) * Math.PI / 2
        const point = new THREE.Vector3(x + 0.8 * radius * Math.cos(a),
          y + 0.8 * radius * Math.sin(a), side * (core.z + 0.6 * radius))
        points.push(point)
      }
      // Preserve the tight corners even on the long sides of the seat.
      const end = points[points.length - 1]
      const span = corner % 2 ? -2 * y : -2 * x
      const count = Math.ceil(Math.abs(span) / 0.045)
      for (let j = 1; j < count; j++) {
        const point = end.clone()
        if (corner % 2) point.y += span * j / count
        else point.x += span * j / count
        points.push(point)
      }
    }
    points.forEach(shape)
    const cord = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), points.length + 32, 0.003, 5, true)
    welts.push(cord.rotateX(tilt).translate(...position))
  }
}

const arch = t => Math.max(0, 1 - t * t)
const horizontal = -Math.PI / 2
// Lower upholstered rail and removable seat. Let the seat settle a little
// under the green cushion, whose bottom rests at 0.549 m.
upholster([0.84, 0.79, 0.13], 0.042, [0, 0.363, 0], horizontal, p => {
  p.x *= 1 + 0.008 * arch(p.z / 0.065)
  return 0.86 - 0.26 * (p.z / 0.065) ** 4
}, [])
upholster([0.642, 0.664, 0.126], 0.045, [0, 0.483, 0.056], horizontal, p => {
  const filling = arch(p.x / 0.321) * arch(p.y / 0.332)
  p.z += filling * (0.017 - 0.015 * Math.exp(-((p.y - 0.13) ** 2) / 0.014))
  p.y *= 1 + 0.018 * arch(p.z / 0.063) * arch(p.x / 0.321)
  return 1 - 0.34 * (p.x / 0.321) ** 8 - 0.22 * Math.min(0, p.z / 0.063) ** 2
}, [-1, 1])
upholster([0.837, 0.56, 0.165], 0.072, [0, 0.693, -0.336], -0.12, p => {
  const width = arch(p.x / 0.419)
  const crown = width * arch(p.y / 0.28)
  p.x *= 0.96 + 0.055 * arch((p.y - 0.08) / 0.34)
  p.y += 0.014 * width * (p.y / 0.28)
  p.z += crown * (p.z > 0 ? 0.016 : -0.007)
  return 0.97 - 0.27 * crown - 0.2 * Math.max(0, -p.y / 0.28)
}, [1])
for (const side of [-1, 1]) {
  upholster([0.121, 0.24, 0.688], 0.045, [side * 0.368, 0.535, 0.03], 0, p => {
    const along = p.z / 0.344
    const top = (p.y / 0.12 + 1) / 2
    p.x *= 1 + 0.09 * arch(p.y / 0.12) * arch(along)
    p.y += top * (0.009 * arch(p.x / 0.061) + 0.085 * ((1 - along) / 2) ** 3)
    p.z += 0.012 * arch(p.x / 0.061) * arch(p.y / 0.12) * along
    return 0.69 + 0.31 * top
  }, [1])
}
const upholstery = mergeGeometries(panels)
const piping = mergeGeometries(welts)
const cloth = new THREE.TextureLoader()
function weave(file, srgb = false) {
  const texture = cloth.load('/textures/' + file)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
const linen = new THREE.MeshPhysicalMaterial({
  color: '#f1e3c9', vertexColors: true, roughness: 0.91,
  map: weave('fabric_detail.jpg', true), normalMap: weave('fabric_normal.jpg'),
  normalScale: new THREE.Vector2(1.3, 1.3), sheen: 0.39,
  sheenColor: new THREE.Color('#ffebca'), sheenRoughness: 0.84,
})

// Turned walnut legs. All four axes are vertical, with a flat sole at y=0.
function turnLegs(profile) {
  const leg = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 20)
  return mergeGeometries([-0.335, 0.335].flatMap(x =>
    [-0.302, 0.302].map(z => leg.clone().translate(x, 0, z))))
}
const legs = turnLegs([[0, 0], [0.021, 0], [0.022, 0.004], [0.023, 0.025],
  [0.035, 0.248], [0.038, 0.273], [0.043, 0.278], [0.043, 0.31], [0, 0.31]])
const collars = turnLegs([[0.022, 0.009], [0.0235, 0.01], [0.0245, 0.028], [0.023, 0.029]])
const walnut = new THREE.MeshStandardMaterial()
{
  const { map, relief } = surfaceMaps('wood', [0.31, 0.3], { turned: true }) // the grain runs up the leg
  finish(walnut, { map, normalMap: relief, roughness: 0.85 }, { OFFICE_RELIEF: '' })
}

export function Armchair(props) {
  return (
    <group name="Armchair" {...props}>
      <Throw />
      <mesh name="Upholstery" geometry={upholstery} material={linen} castShadow receiveShadow />
      <mesh geometry={piping} castShadow receiveShadow>
        <meshStandardMaterial color="#cdb898" roughness={0.93} />
      </mesh>
      <mesh name="WalnutLegs" geometry={legs} material={walnut} castShadow receiveShadow />
      <mesh geometry={collars} castShadow receiveShadow>
        <meshStandardMaterial color="#cb9957" metalness={0.77} roughness={0.34} />
      </mesh>
      <Cushion />
    </group>
  )
}
