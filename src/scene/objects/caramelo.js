import * as THREE from 'three'
import { smooth } from '../state.js'
import { combFur, EYES, growFur, skin } from './fur.js'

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
const eyeShape = new THREE.SphereGeometry(1, 24, 16)
const iris = new THREE.MeshPhysicalMaterial({ color: '#4a2410', roughness: 0.12 })
const pupil = new THREE.MeshStandardMaterial({ color: '#060302', roughness: 0.1 })
const rim = new THREE.MeshStandardMaterial({ color: '#160c07', roughness: 0.55 })
const catchlight = new THREE.MeshBasicMaterial({ color: '#cdb893' })

// The scan sleeps, so the open eyes are set over its shut lids: a dark rim, a
// brown iris and a wide pupil, drooping a little at the outer corner.
function eyes(head) {
  return [[-0.26, 1], [0.67, -1]].map(([yaw, side], i) => {
    const lid = new THREE.Group()
    lid.position.copy(EYES[i]).sub(pivot)
    lid.rotation.set(-0.2, yaw, 0.115 + 0.13 * side, 'YXZ')
    const part = (material, size, at = [0, 0, 0]) => {
      const m = new THREE.Mesh(eyeShape, material)
      m.scale.set(...size)
      m.position.set(...at)
      m.userData.noBake = true
      lid.add(m)
    }
    part(rim, [0.0152, 0.0112, 0.0068])
    part(iris, [0.0118, 0.0092, 0.0088])
    part(pupil, [0.0062, 0.0062, 0.0046], [0, 0.0004, 0.0052])
    part(catchlight, [0.0011, 0.0011, 0.0008], [-0.003, 0.0034, 0.0086])
    lid.visible = false
    head.add(lid)
    return lid
  })
}

// Bind a private copy so the cached GLB and its breath shape stay intact.
export function rigCaramelo(source, furry) {
  const geometry = source.geometry.clone()
  headWeights(geometry)
  combFur(geometry)
  const coat = source.material.clone()
  coat.metalness = 0
  coat.roughnessMap = null
  coat.roughness = 0.9
  coat.color.setRGB(1.12, 1.52, 2.4) // the lamps are warm already
  skin(coat, furry)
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
  if (furry) growFur(dog)

  function pose(lift, turn, nod, open, sway = 0, tilt = 0) {
    neck.rotation.x = -0.88 * lift
    head.rotation.set(0.49 * lift + nod, turn, -0.11 * lift - turn * 0.14 + tilt, 'XYZ')
    ears[0].rotation.z = 0.31 * lift + sway
    ears[1].rotation.z = -0.14 * lift + sway
    for (const lid of lids) {
      lid.visible = open > 0.05
      lid.scale.y = Math.max(0.01, open)
    }
  }
  return { dog, pose }
}

// Awake he lies with his head up, looking round and blinking; every so often
// he puts it down on his paws and dozes. Time runs in seconds from waking.
const AWAKE = 52, DOZE = 19
export const cycle = AWAKE + DOZE
export const wakeAt = AWAKE + DOZE - 2.1 // where a click takes a sleeping dog
export const asleep = (t) => t > AWAKE + 1.2 && t < wakeAt
const GLANCES = [[0, 0, 0], [5, 0.3, 0.03], [10.5, -0.22, -0.02], [17, 0.02, 0.05], [24, -0.34, 0.02], [29, 0.12, -0.03], [36, 0.3, 0.06], [42, 0, 0.01], [AWAKE, 0, 0.04]]
export function live(pose, t, attention) {
  const ramp = (start, end) => smooth((t - start) / (end - start))
  const down = ramp(AWAKE, AWAKE + 3.2) * (1 - ramp(cycle - 2, cycle))
  let turn = 0, nod = 0
  for (let i = 0; i < GLANCES.length - 1; i++) {
    const [at, a, b] = GLANCES[i], [next, c, d] = GLANCES[i + 1]
    if (t < at || t > next) continue
    const k = smooth((t - at) / 1.3)
    const [, a0, b0] = GLANCES[Math.max(i - 1, 0)]
    turn = a0 + (a - a0) * k
    nod = b0 + (b - b0) * k
    if (i === GLANCES.length - 2) { turn = a + (c - a) * k; nod = b + (d - b) * k }
  }
  let blink = 0
  for (const [every, shift] of [[4.7, 1.3], [7.9, 3.1]]) blink = Math.max(blink, 1 - Math.abs(((t + shift) % every) - 0.11) / 0.11)
  const drowsy = ramp(AWAKE - 5, AWAKE + 1.6) * (1 - ramp(cycle - 2.1, cycle - 1.5))
  const open = (1 - Math.max(0, blink)) * (1 - drowsy) * 0.92
  const twitch = Math.exp(-(((t % 13.7) - 6) ** 2) * 9) * 0.12
  // `attention` (1 fading to 0) after a click: he lifts his head and tilts it at you
  pose((0.74 + 0.2 * attention) * (1 - down), (turn * (1 - attention)) * (1 - down), (nod - 0.05 * attention) * (1 - down), Math.max(open, attention * (1 - drowsy)), twitch + 0.1 * attention, 0.2 * attention)
}
