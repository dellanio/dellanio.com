import * as THREE from 'three'
import { smooth } from '../state.js'

// The jaw rests on the forepaws. Follow the connected surface from the
// nose, cutting at the shoulders, rather than lifting everything in front.
function headWeights(geometry) {
  const { position: p } = geometry.attributes
  const cut = 0.105
  const parent = new Uint32Array(p.count)
  const seams = new Map()
  let nose = 0
  for (let i = 0; i < p.count; i++) {
    parent[i] = i
    if (p.getZ(i) > p.getZ(nose)) nose = i
    if (p.getZ(i) < cut) continue
    // Draco duplicates the same point on both sides of a UV seam.
    const key = p.getX(i) + ',' + p.getY(i) + ',' + p.getZ(i)
    if (seams.has(key)) parent[i] = seams.get(key)
    else seams.set(key, i)
  }
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const triangles = geometry.index.array
  for (let i = 0; i < triangles.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = triangles[i + j], b = triangles[i + (j + 1) % 3]
      if (p.getZ(a) >= cut && p.getZ(b) >= cut) parent[root(a)] = root(b)
    }
  }
  const head = root(nose)
  const indices = new Uint8Array(p.count * 4)
  const weights = new Float32Array(p.count * 4)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const skull = root(i) === head
    const upper = smooth((y - 0.115) / 0.09) * smooth((-x - 0.035) / 0.1)
    const blend = smooth((z + 0.05) / 0.244) * upper
    const w = skull ? Math.max(blend, smooth((z - cut) / 0.105)) : z < cut ? blend : 0
    // Outer tips hang from the skull. Never include a paw below an ear.
    const left = x < -0.235
    const tip = left ? (-x - 0.301) / 0.083 : (x + 0.16) / 0.065
    const ear = skull ? w * smooth(tip) * smooth((0.292 - z) / 0.052) : 0
    indices[4 * i + 1] = 1
    indices[4 * i + 2] = left ? 2 : 3
    weights[4 * i] = 1 - w
    weights[4 * i + 1] = w - ear
    weights[4 * i + 2] = ear
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
}

const pivot = new THREE.Vector3(-0.229, 0.131, 0.216)
const base = new THREE.Vector3(-0.235, 0.13, 0.073)
const eyeShape = new THREE.SphereGeometry(1, 16, 10)
const iris = new THREE.MeshPhysicalMaterial({
  color: '#391b0b', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.07,
})
const catchlight = new THREE.MeshBasicMaterial({ color: '#ffdfac' })

function eyes(head) {
  return [
    [-0.251, 0.105, 0.318, -0.26],
    [-0.175, 0.115, 0.311, 0.67],
  ].map(([x, y, z, yaw]) => {
    const lid = new THREE.Group()
    lid.position.set(x, y, z).sub(pivot)
    lid.rotation.set(-0.13, yaw, 0.115, 'YXZ')
    const eye = new THREE.Mesh(eyeShape, iris)
    eye.scale.set(0.014, 0.0085, 0.007)
    const glint = new THREE.Mesh(eyeShape, catchlight)
    glint.position.set(-0.0035, 0.0022, 0.0065)
    glint.scale.setScalar(0.00135)
    lid.add(eye, glint)
    lid.visible = false
    head.add(lid)
    return lid
  })
}

// Bind a private copy so the cached GLB and its breath shape stay intact.
export function rigCaramelo(source) {
  const geometry = source.geometry.clone()
  headWeights(geometry)
  const coat = source.material.clone()
  coat.metalness = 0
  coat.roughnessMap = null
  coat.roughness = 0.9
  coat.color.multiplyScalar(1.22)
  const dog = new THREE.SkinnedMesh(geometry, coat)
  dog.name = 'Caramelo'
  dog.castShadow = dog.receiveShadow = true
  const body = new THREE.Bone()
  const neck = new THREE.Bone()
  const head = new THREE.Bone()
  neck.position.copy(base)
  head.position.copy(pivot).sub(base)
  body.add(neck)
  neck.add(head)
  dog.add(body)
  const ears = [-0.315, -0.152].map(x => {
    const ear = new THREE.Bone()
    ear.position.set(x, 0.164, 0.219).sub(pivot)
    head.add(ear)
    return ear
  })
  dog.bind(new THREE.Skeleton([body, head, ...ears]))
  const lids = eyes(head)
  // Include the raised head when the sleeping silhouette leaves the frustum.
  dog.computeBoundingSphere()
  dog.boundingSphere.radius += 0.18

  function pose(lift, turn, nod, open, sway = 0) {
    neck.rotation.x = -0.88 * lift
    head.rotation.set(0.49 * lift + nod, turn, -0.11 * lift - turn * 0.14, 'XYZ')
    ears[0].rotation.z = 0.31 * lift + sway
    ears[1].rotation.z = -0.14 * lift + sway
    for (const lid of lids) {
      lid.visible = open > 0.05
      lid.scale.y = Math.max(0.01, open)
    }
  }
  return { dog, pose }
}

export const lookDuration = 6.4
export function lookAround(pose, t, direction) {
  const ramp = (start, end) => smooth((t - start) / (end - start))
  const lift = ramp(0.22, 1.57) - ramp(4.78, 6.24)
  const turn = direction * (0.31 * (ramp(1.24, 2.18) - ramp(2.7, 3.94))
    - 0.35 * (ramp(2.7, 3.94) - ramp(4.49, 5.47)))
  const nod = 0.052 * (ramp(1.63, 2.32) - ramp(2.76, 3.6))
    - 0.062 * (ramp(3.61, 4.22) - ramp(4.48, 5.15))
  const blink = ramp(2.79, 2.89) - ramp(2.89, 3.05)
  const open = (ramp(0, 0.46) - ramp(5.28, 6.02)) * (1 - blink)
  const sway = 0.1 * direction * (ramp(1.35, 1.94) - ramp(1.94, 2.45)
    - ramp(2.8, 3.63) + ramp(3.63, 4.19))
  pose(lift, turn, nod, open, sway)
}
