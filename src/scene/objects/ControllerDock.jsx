import React from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Box, Hotspot } from '../primitives'
import { canvasMap, reflections } from './sideboardFinish'

// Local modelling units are millimetres, with +Z pointing out of the face.
// Parts with the same finish are batched by the sideboard's existing Merge.
const sticks = [[-43, 5], [20, -16]]
const cross = [-20, -16]
const buttons = [[43, 17], [31, 5], [55, 5], [43, -7]]
const system = [[0, 21], [-12, 4], [12, 4], [0, -9]]

const finish = { envMap: reflections, envMapIntensity: 1.65 }
const rubber = { ...finish, roughness: 0.72 }
const graphite = { ...finish, roughness: 0.34, metalness: 0.13 }
const black = { ...finish, roughness: 0.44 }
const socket = { ...finish, roughness: 0.53 }

// Colour and baked occlusion follow the moulding, including the short soft
// shadow of each raised thumbstick. Fine stippling softens into the mipmaps.
const mould = canvasMap(1024, 768, (g) => {
  const grain = g.createImageData(1024, 768)
  let seed = 77
  for (let i = 0; i < grain.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const value = 233 + (seed >>> 28)
    grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = value
    grain.data[i + 3] = 255
  }
  g.putImageData(grain, 0, 0)
  g.setTransform(5, 0, 0, -5, 512, 288)
  function shade([x, y], r, spread, alpha) {
    const grad = g.createRadialGradient(x, y, r * 0.83, x, y, r + spread)
    grad.addColorStop(0, `rgba(0,0,0,${alpha})`)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(x - r - spread, y - r - spread, 2 * (r + spread), 2 * (r + spread))
  }
  for (const [x, y] of sticks) {
    shade([x + 2, y - 5], 10, 9, 0.45)
    shade([x, y], 13, 2.5, 0.68)
  }
  shade(cross, 13.5, 3, 0.7)
  buttons.forEach((p) => shade(p, 5.65, 2, 0.72))
  system.forEach((p, i) => shade(p, i ? 3.8 : 8.2, 1.8, 0.58))
})

// Continuous loft from the rear cover to the rolled lip of the front plate.
// The handles curve away from the player and have a wider roll than the top.
const outline = [
  [0, 34], [25, 34.5], [46, 35], [58, 32], [66, 24], [72, 9],
  [79, -14], [84, -39], [83, -56], [77, -65], [69, -69], [60, -68],
  [50, -59], [38, -40], [30, -33], [19, -31], [0, -31],
]
// Interpolating two matching contours keeps the bevel from folding over
// itself at the tight bends around the grip tips.
function contourCurve(half) {
  const points = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])]
  return new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true)
}
const perimeter = contourCurve(outline)
const insetEdge = contourCurve([
  [0, 22], [25, 22.5], [45, 23], [51, 22], [55, 19], [60, 5],
  [65, -17], [68, -36], [68, -47], [67, -51], [65, -52], [63, -51],
  [60, -47], [49, -32], [37, -22], [20, -19], [0, -19],
])
const edge = Array.from({ length: 144 }, (_, i) => {
  const t = perimeter.getUtoTmapping(i / 144)
  return { outer: perimeter.getPoint(t), inner: insetEdge.getPoint(t) }
})
const curl = (y) => 0.005 * Math.max(0, -y - 19) ** 2

function shell(profile, cap) {
  const vertices = [], uv = [], indices = []
  const count = edge.length
  for (const [row, [inset, height]] of profile.entries()) {
    const contour = []
    edge.forEach(({ outer, inner }, i) => {
      const { x, y } = outer.clone().lerp(inner, inset / 12)
      vertices.push(x, y, height - curl(y))
      uv.push(0.5 + x * 5 / 1024, 0.625 + y * 5 / 768)
      contour.push(new THREE.Vector2(x, y))
      if (row === 0) return
      const a = row * count + i
      const b = row * count + (i + 1) % count
      indices.push(a - count, a, b, a - count, b, b - count)
    })
    if (row === cap) {
      const start = row * count
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
        indices.push(start + a, start + (row ? b : c), start + (row ? c : b))
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  // Match normals across the long triangles of the gently curved face.
  if (cap !== undefined) {
    const sign = cap ? 1 : -1
    for (let i = cap * count; i < (cap + 1) * count; i++) {
      const slope = 0.01 * Math.max(0, -vertices[i * 3 + 1] - 19)
      const z = sign / Math.hypot(1, slope)
      geo.attributes.normal.setXYZ(i, 0, -slope * z, z)
    }
  }
  return geo
}
const rear = shell([[10, -15], [5, -13], [2, -9], [0.6, -4], [0.6, 0]], 0)
const gasket = shell([[0.72, -1], [0.72, 2]])
const front = shell([[0.4, 1], [0, 2], [0.05, 6], [0.5, 10], [1.7, 14], [3.5, 17], [6, 19], [9, 20.5], [12, 21]], 8)

// Lathed profiles describe a real concave stick, its rubber lip and the
// exposed ball joint underneath. Its outer band has a knurled grip.
function turned(profile, steps = 40) {
  return new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), steps).rotateX(Math.PI / 2)
}
const well = turned([[13.1, -1.6], [13, 0.45], [12.6, 0.9], [12.1, 1], [11.6, 0.55], [0, 0.35]])
const stem = turned([[11, 0.35], [10.3, 1.2], [7.6, 3.4], [5.2, 4.5], [4.5, 5], [4.5, 10], [9, 11]])
const thumb = turned([[4.4, 8.2], [9.5, 9.9], [10, 10.6], [10, 13], [9.6, 13.8], [8.9, 14.25], [8, 14.1], [7.35, 13.4], [6.6, 12.9], [4, 12.4], [0, 12.2]], 96)
const grip = thumb.attributes.position
for (let i = 0; i < grip.count; i++) {
  if (grip.getZ(i) >= 10.5 && grip.getZ(i) <= 13.8 && Math.floor(i / 11) % 2) {
    grip.setXY(i, grip.getX(i) * 0.975, grip.getY(i) * 0.975)
  }
}
thumb.computeVertexNormals()

// One print atlas for all eight domed keys, including the two system icons.
const print = canvasMap(1024, 512, (g) => {
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 176px Arial'
  g.fillStyle = '#15171b'
  g.fillRect(0, 0, 1024, 512)
  ;['Y', 'X', 'B', 'A'].forEach((key, i) => {
    g.fillStyle = ['#ffda25', '#29a9ff', '#ff4231', '#67ef53'][i]
    g.fillText(key, 128 + i * 256, 140)
  })
  g.fillStyle = '#f6f7f9'
  g.beginPath()
  g.arc(128, 384, 111, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#15171b'
  g.fill(new Path2D('M41 317 Q74 294 128 338 Q182 294 215 317 Q192 316 153 364 Q220 445 205 468 Q194 440 128 393 Q62 440 51 468 Q36 445 103 364 Q64 316 41 317'))
  g.strokeStyle = '#f0f2f5'
  g.lineWidth = 12
  g.strokeRect(328, 335, 78, 60)
  g.fillRect(362, 370, 82, 61)
  g.strokeRect(362, 370, 82, 61)
  g.fillStyle = g.strokeStyle
  for (const y of [347, 384, 421]) g.fillRect(579, y - 6, 122, 12)
  g.lineWidth = 9
  g.strokeRect(862, 377, 68, 59)
  g.fill(new Path2D('M890 400 L890 350 L874 350 L896 321 L918 350 L902 350 L902 400 Z'))
})
const keys = Array.from({ length: 8 }, (_, i) => {
  const geo = turned([[1, -0.3], [1, 0.32], [0.95, 0.5], [0.82, 0.59], [0.5, 0.65], [0, 0.67]], 28)
  const { position, uv } = geo.attributes
  for (let j = 0; j < position.count; j++) {
    uv.setXY(j, ((i % 4) + 0.5 + position.getX(j) * 0.49) / 4, (i < 4 ? 0.75 : 0.25) + position.getY(j) * 0.245)
  }
  return geo
})
const keyFinish = { ...finish, envMapIntensity: 3.8, map: print, emissiveMap: print, emissive: '#ffffff', emissiveIntensity: 0.44, roughness: 0.16 }
const rim = turned([[1.12, -0.5], [1.12, 0.025], [1.08, 0.11], [1, 0.11], [0.98, 0.01]], 28)

// Raised cross with recessed, sloping diagonals on the hybrid D-pad.
const [dPad, diagonals] = (() => {
  const vertices = [], recesses = []
  for (let i = 0; i < 4; i++) {
    const point = (x, y, z) => [[x, y, z], [-y, x, z], [-x, -y, z], [y, -x, z]][i]
    function quad(a, b, c, d) {
      vertices.push(...a, ...b, ...c, ...a, ...c, ...d)
    }
    const w = 4.3, r = 10.7
    const a = point(w, -w, 2.8), b = point(w, w, 2.8)
    const c = point(r, -w, 5), d = point(r, w, 5)
    const e = point(r, w, 3.6), f = point(w, r, 3.6)
    quad(a, c, d, b)
    recesses.push(...b, ...e, ...f, ...b, ...d, ...e, ...b, ...f, ...point(w, r, 5))
    quad(point(r, -w, 0.6), point(r, w, 0.6), d, c)
    quad(point(r, w, 0.6), point(w, r, 0.6), f, e)
    vertices.push(0, 0, 2.6, ...a, ...b)
  }
  return [vertices, recesses].map((positions) => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.computeVertexNormals()
    return geo
  })
})()

// Curve the outer ends of the bumpers down around the shoulder.
const trigger = new RoundedBoxGeometry(27, 17, 17, 2, 5)
const bridge = new RoundedBoxGeometry(41, 7, 17, 2, 3)
const bumpers = [-1, 1].map((side) => {
  const bumper = new RoundedBoxGeometry(43, 12, 18, 2, 4.5)
  const { position, normal } = bumper.attributes
  for (let i = 0; i < position.count; i++) {
    const t = (side * position.getX(i) + 21.5) / 43
    position.setY(i, position.getY(i) - 5 * t ** 3)
    position.setZ(i, position.getZ(i) - 3 * t ** 2)
    normal.setX(i, normal.getX(i) + side * (15 * t ** 2 * normal.getY(i) + 6 * t * normal.getZ(i)) / 43)
  }
  bumper.normalizeNormals()
  return bumper
})

function Part({ geometry, color, mat = black, ...props }) {
  return (
    <mesh geometry={geometry} castShadow receiveShadow {...props}>
      <meshStandardMaterial color={color} {...mat} />
    </mesh>
  )
}

function Gamepad({ dark, x }) {
  const color = dark ? '#414349' : '#d2fa21'
  const gripColor = dark ? '#3f4146' : '#b0d20e'
  return (
    <group position={[x, 0.094, 0.005]} rotation={[1.2 - Math.PI / 2, 0, 0]} scale={0.001}>
      <Part geometry={rear} color={dark ? '#292b30' : '#f1f1e8'} mat={rubber} />
      <Part geometry={gasket} color="#101015" />
      <Part geometry={front} color={color} mat={{ ...finish, map: mould, roughness: 0.56 }} />
      {/* Shoulder buttons and triggers sit proud of the faceplate. */}
      {[-1, 1].map((s, i) => (
        <group key={s} position={[42 * s, 34, 2]}>
          <Part geometry={bumpers[i]} color="#2a2c31" mat={graphite} />
          <Part geometry={trigger} position={[s * 5, 0, -13]} color="#36383c" mat={black} />
        </group>
      ))}
      <Part geometry={bridge} position={[0, 33.5, 3]} color="#191a1e" mat={graphite} />
      <group position={[0, 0, 21]}>
        {sticks.map(([sx, sy]) => (
          <group key={sx} position={[sx, sy, 0]}>
            <Part geometry={well} color="#151619" mat={socket} />
            <Part geometry={stem} color="#34363a" mat={graphite} />
            <Part geometry={thumb} color={gripColor} mat={rubber} />
          </group>
        ))}
        <group position={[...cross, 0]}>
          <Part geometry={well} color="#0e0f13" mat={socket} />
          <Part geometry={dPad} color="#4e5158" mat={graphite} />
          <Part geometry={diagonals} color="#34363a" mat={graphite} />
        </group>
        {[...buttons, ...system].map(([bx, by], i) => {
          const r = i < 4 ? 5.1 : i === 4 ? 7.2 : 3.7
          const scale = i === 7 ? [5.3, 3, 3.5] : [r, r, i === 4 ? 4.5 : r]
          return (
            <group key={i} position={[bx, by, 0]} scale={scale}>
              <Part geometry={rim} color="#222429" mat={graphite} />
              <Part geometry={keys[i]} color="#ffffff" mat={keyFinish} />
            </group>
          )
        })}
      </group>
    </group>
  )
}

// Soft contact on the dock below the grips. Keep the falloff inside its lip.
const contact = canvasMap(512, 128, (g) => {
  g.scale(512 / 380, 128 / 110)
  for (const x of [100, 280]) {
    for (const dx of [-65, 65]) {
      const shadow = g.createRadialGradient(x + dx, 78, 6, x + dx, 78, 24)
      shadow.addColorStop(0, 'rgba(0,0,0,0.96)')
      shadow.addColorStop(0.45, 'rgba(0,0,0,0.65)')
      shadow.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = shadow
      g.fillRect(x + dx - 24, 54, 48, 48)
    }
  }
})

export function ControllerDock(props) {
  return (
    <group {...props}>
      <Hotspot id="games" label="Games" marker={[0, 0.26, 0]}>
        <Box radius={0.008} size={[0.38, 0.03, 0.11]} position={[0, 0.015, 0]} color="#25262b" mat={black} />
        <Box radius={0.001} size={[0.34, 0.003, 0.004]} position={[0, 0.02, 0.056]} color="#4cd137" mat={{ emissive: '#4cd137', emissiveIntensity: 1.2 }} />
        <mesh position={[0, 0.03015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.38, 0.11]} />
          <meshBasicMaterial map={contact} transparent depthWrite={false} />
        </mesh>
        <Gamepad x={-0.09} />
        <Gamepad x={0.09} dark />
      </Hotspot>
    </group>
  )
}

