import React, { useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ROOM } from '../Room'
import { shadowState, smooth, timeState } from '../state'
import { atlasTile } from '../render/spotShadows'
import { bounced } from '../render/irradiance'
import { Morph, QualityContext } from '../primitives'
import { canvasMap } from './sideboardFinish'

// Low enough to show at the top of the office view, high enough to clear the sign behind.
const drop = 0.31
const origin = new THREE.Vector3(1.59, ROOM.height - drop, -1.02)
const railLength = 1.86
const pivotY = -0.177
const lip = 0.098
const down = new THREE.Vector3(0, -1, 0)
const black = new THREE.MeshStandardMaterial({
  color: '#343435', roughness: 0.65, metalness: 0.75,
})
const reflector = new THREE.MeshStandardMaterial({
  color: '#e9d7b2', roughness: 0.24, metalness: 0.82,
})
const bulb = new THREE.MeshBasicMaterial({ color: [3.3, 2.95, 2.3], toneMapped: false })

// World-space targets: window/sign, desktop, central floor and portfolio.
const heads = [
  { aim: [1.45, 2.36, -4.45], power: 8, angle: 0.63 },
  { aim: [0.08, 0.85, 2.85], power: 7, angle: 0.54 },
  { aim: [0.25, 0, 0.35], power: 4.5, angle: 0.52 },
  { aim: [4.87, 2.2, -2.3], power: 12, angle: 0.61 },
].map(({ aim, power, angle }, i) => {
  const pivot = new THREE.Vector3((i - 1.5) * 0.5, pivotY, 0)
  const axis = new THREE.Vector3(...aim).sub(origin).sub(pivot).normalize()
  const yaw = Math.atan2(axis.x, axis.z)
  const swivel = new THREE.Matrix4().makeRotationY(yaw).setPosition(pivot)
  const head = swivel.clone().multiply(new THREE.Matrix4().makeRotationX(-down.angleTo(axis)))
  const mouth = pivot.clone().addScaledVector(axis, lip)
  return { x: pivot.x, swivel, head, mouth, power, angle, aim }
})

// Diffuse bounce and the mounting strip's soft contact shadow on the plaster.
// This layer needs no extra light or shadow sampler.
const bounce = canvasMap(768, 512, g => {
  g.setTransform(160, 0, 0, -160, 384, 256)
  const wash = (x, z, width, depth, color) => {
    g.save()
    g.translate(x, z)
    g.scale(width, depth)
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    fade.addColorStop(0, color)
    fade.addColorStop(0.7, 'rgba(255,240,218,0.025)')
    fade.addColorStop(1, 'rgba(255,240,218,0)')
    g.fillStyle = fade
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }
  wash(0, 0, 2.4, 1.58, 'rgba(255,240,218,0.16)')
  for (const { x, mouth } of heads) {
    wash(x + (mouth.x - x) * 4, mouth.z * 4, 0.62, 0.54, 'rgba(255,242,222,0.22)')
  }
  g.filter = 'blur(5px)'
  g.fillStyle = 'rgba(25,15,7,0.76)'
  g.fillRect(-railLength / 2, -0.037, railLength, 0.085)
  g.fillRect(-0.084, -0.07, 0.168, 0.14)
})

function box(w, h, d, x, y, z) {
  return new RoundedBoxGeometry(w, h, d, 1, 0.002).translate(x, y, z)
}

function cylinder(r, h, y) {
  return new THREE.CylinderGeometry(r, r, h, 16).translate(0, y, 0)
}

function batch(geometries) {
  return mergeGeometries(geometries.map(g => g.index ? g.toNonIndexed() : g))
}

function spun(profile) {
  return new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 28)
}

// Feed box and suspension plates sit flush against the ceiling.
const rail = batch([
  box(railLength, 0.031, 0.043, 0, -0.0155, 0),
  ...[-1, 1].map(s => box(railLength - 0.01, 0.007, 0.011, 0, -0.0345, s * 0.015)),
  box(0.134, 0.036, 0.117, 0, drop - 0.018, 0),
  cylinder(0.005, drop, drop / 2),
  ...[-1, 1].flatMap(s => [
    cylinder(0.01, drop, drop / 2).translate(s * 0.68, 0, 0),
    cylinder(0.044, 0.024, drop - 0.012).translate(s * 0.68, 0, 0),
  ]),
  ...heads.map(({ x }) => box(0.106, 0.031, 0.055, x, -0.05, 0)),
])

const fork = batch([
  cylinder(0.016, 0.024, 0.102),
  box(0.111, 0.011, 0.024, 0, 0.09, 0),
  ...[-1, 1].flatMap(s => [
    box(0.009, 0.098, 0.024, s * 0.051, 0.043, 0),
    cylinder(0.013, 0.018, 0).rotateZ(Math.PI / 2).translate(s * 0.051, 0, 0),
    cylinder(0.007, 0.004, 0).rotateZ(Math.PI / 2).translate(s * 0.061, 0, 0),
  ]),
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.099, 0), new THREE.Vector3(0.02, 0.08, -0.04),
    new THREE.Vector3(0.015, 0.052, -0.048), new THREE.Vector3(0, 0.025, -0.012),
  ]), 12, 0.0026, 6),
])
const barrel = spun([
  [0.039, -0.079], [0.039, -0.096], [0.04, -lip], [0.044, -lip],
  [0.046, -0.096], [0.046, 0.047], [0.045, 0.051], [0.042, 0.054], [0, 0.054],
])
const ring = spun([[0.031, -0.083], [0.038, -0.094], [0.0395, -0.094]])
const lens = spun([[0, -0.086], [0.023, -0.085], [0.032, -0.083]])

// One instanced draw per finish/axis. The brackets rotate only about Y,
// while the barrel, reflector and lens also pivot on the side bolts.
function Copies({ geometry, material, axis = 'head', castShadow = true }) {
  const ref = useRef()
  useLayoutEffect(() => {
    heads.forEach((head, i) => ref.current.setMatrixAt(i, head[axis]))
    ref.current.instanceMatrix.needsUpdate = true
  }, [axis])
  return (
    <instancedMesh ref={ref} args={[geometry, material, heads.length]}
      castShadow={castShadow} receiveShadow raycast={() => null} />
  )
}

// The lamps stay mounted at night, switched off: their number is part of every shader.
export function TrackLights() {
  const lights = useMemo(() => heads.map(({ aim, angle, mouth }) => {
    const light = new THREE.SpotLight('#fff3e2', 0, 8, angle, 0.72, 2)
    light.position.copy(origin).add(mouth)
    light.target.position.set(...aim)
    light.castShadow = true
    light.shadow.camera.near = 0.08
    light.shadow.bias = -0.001
    light.shadow.normalBias = 0.003
    light.shadow.autoUpdate = false
    return light
  }), [])
  const lastBake = useRef(-1)
  const lastBakeTime = useRef(0)
  const low = useContext(QualityContext)
  useLayoutEffect(() => {
    lastBake.current = -1
    const release = lights.map((light, i) => atlasTile(light, i, low ? 512 : 1024))
    return () => release.forEach(done => done())
  }, [lights, low])
  useFrame(() => {
    const t = timeState.t
    const settled = t === 0
    const power = 1 - smooth(t * 2)
    // Coalesce bursts of GLB mounts. Each rebake redraws all four maps.
    const now = performance.now()
    const bake = settled && lastBake.current !== shadowState.revision &&
      (lastBake.current === -1 || now - lastBakeTime.current > 180)
    lights.forEach((light, i) => {
      light.intensity = heads[i].power * 0.89 * power
      if (bake) light.shadow.needsUpdate = true
    })
    if (!settled) lastBake.current = -1
    if (bake) {
      lastBake.current = shadowState.revision
      lastBakeTime.current = now
    }
  })

  return lights.map((light, i) => (
    <React.Fragment key={i}>
      <primitive object={light.target} />
      <primitive object={light} name={'Track ' + (i + 1)} />
    </React.Fragment>
  ))
}

// The rail and its four heads, folding up into the ceiling when the bar opens.
export function OfficeTrack() {
  const wash = useRef()
  useFrame(() => { wash.current.opacity = bounced.ready ? 0 : 1 }) // painted bounce, only where none is traced
  return (
    <Morph phase="day" delay={0.12} position={[origin.x, ROOM.height, origin.z]}>
      <group name="OfficeTrack" position-y={-drop}>
        <mesh position-y={drop - 0.001} rotation-x={Math.PI / 2} raycast={() => null}>
          <planeGeometry args={[4.8, 3.2]} />
          <meshBasicMaterial ref={wash} map={bounce} transparent depthWrite={false} />
        </mesh>
        <mesh geometry={rail} material={black} castShadow receiveShadow />
        <Copies geometry={fork} material={black} axis="swivel" />
        <Copies geometry={barrel} material={black} />
        <Copies geometry={ring} material={reflector} castShadow={false} />
        <Copies geometry={lens} material={bulb} castShadow={false} />
      </group>
    </Morph>
  )
}
