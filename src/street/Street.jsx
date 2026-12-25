import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { office } from '../scene/render/shading'
import { openStreet } from './assets'
import { prepare, settle } from './prepare'
import { dress } from './materials'
import { buildSky, buildEnvironment } from './sky'
import { buildWater } from './water'
import { buildPlants } from './plants'
import { sunDirection, sunLight } from './shading'
import { StreetRenderer } from './StreetRenderer'
import { Credits } from './Credits'
import { freeOnLeave } from '../street-link'

// Where the visitor may stand: eye, what it looks at, and height of the view in
// degrees on a wide screen. Upright screens keep `span`, the width in degrees.
const VIEWS = {
  margem: { from: [-1, 1.9, 143.4], to: [-1, 8.6, 0], fov: 19, span: 24, turn: 0.35 },
  frente: { from: [-1.2, 1.65, 20.6], to: [-1.2, 5.9, 0], fov: 44, span: 50, turn: 1.5 },
  longo: { from: [-33, 1.65, 20.6], to: [8, 4.1, 5.2], fov: 38, span: 44, turn: 1.5 },
}
const SHADOW = { x: 74, y: 21, near: 1, far: 260 } // half width and height of the sun's view, and its depth

function build(assets, tier, gl) {
  const root = new THREE.Group()
  for (const name of Object.keys(assets.scenes)) root.add(dress(assets.scenes[name], name, assets))
  if (tier === 'low') root.traverse((o) => { if (o.material?.defines?.STREET_WIRE === '') o.material.transparent = true }) // see shading.js
  const plants = buildPlants(tier)
  const water = buildWater(assets, tier !== 'low'), sky = buildSky(assets)
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(1, sunLight.y / sunLight.x, sunLight.z / sunLight.x), sunLight.x)
  sun.target.position.set(6, 2, 6)
  sun.position.copy(sun.target.position).addScaledVector(sunDirection, 140)
  sun.castShadow = true
  sun.shadow.mapSize.set(...{ low: [2048, 1024], medium: [4096, 2048], high: [Math.min(8192, gl.capabilities.maxTextureSize), 2048] }[tier])
  Object.assign(sun.shadow.camera, { left: -SHADOW.x, right: SHADOW.x, top: SHADOW.y, bottom: -SHADOW.y, near: SHADOW.near, far: SHADOW.far })
  sun.shadow.bias = -0.00006
  sun.shadow.normalBias = 0.035
  office.oSunSoft.value.set(0.0105, 2 * SHADOW.x, 2 * SHADOW.y, SHADOW.far - SHADOW.near)
  root.add(plants.group, water, sky, sun, sun.target)
  return { root, water, sky, unmirrored: plants.unmirrored, environment: buildEnvironment(gl, assets) }
}

// Stands still and looks around: drag to turn the head.
function Visitor({ view }) {
  const { camera, gl, size } = useThree()
  const head = useRef({ yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0 }).current
  const { from, to, fov, span, turn } = VIEWS[view]
  const home = useMemo(() => {
    const d = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize()
    return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y) }
  }, [from, to])
  const aspect = size.width / size.height
  useEffect(() => {
    camera.position.set(...from)
    camera.rotation.order = 'YXZ'
    const narrow = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(span / 2)) / aspect))
    camera.fov = Math.min(78, Math.max(fov, narrow))
    camera.updateProjectionMatrix()
  }, [camera, from, fov, span, aspect])
  useEffect(() => { Object.assign(head, { yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0 }) }, [head, view])
  useEffect(() => {
    const el = gl.domElement
    let last = null
    const down = (e) => { last = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId) }
    const move = (e) => {
      if (!last) return
      const scale = THREE.MathUtils.degToRad(camera.fov) / el.clientHeight
      head.wantYaw = THREE.MathUtils.clamp(head.wantYaw + (e.clientX - last[0]) * scale, -turn, turn)
      head.wantPitch = THREE.MathUtils.clamp(head.wantPitch + (e.clientY - last[1]) * scale, -0.6 - home.pitch, 0.7 - home.pitch)
      last = [e.clientX, e.clientY]
    }
    const up = () => { last = null }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }, [gl, camera, head, home, turn])
  useFrame((_, delta) => {
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 9)
    head.yaw += (head.wantYaw - head.yaw) * k
    head.pitch += (head.wantPitch - head.pitch) * k
    camera.rotation.set(home.pitch + head.pitch, home.yaw + head.yaw, 0)
  })
  return null
}

function World({ files, tier, onStep, onReady, onError }) {
  const { gl, scene, camera } = useThree()
  const [world, setWorld] = useState(null)
  useEffect(() => {
    let gone = false
    gl.debug.checkShaderErrors = import.meta.env.DEV // reading the logs stalls the first frame of each material
    ;(async () => {
      const assets = await openStreet(files)
      const ready = await prepare({ gl, scene, camera, tier, assets, build: () => build(assets, tier, gl), onStep: (share) => gone || onStep(share * 0.95) })
      if (gone) return
      setWorld(ready)
      await settle(gl)
      if (!gone) onReady()
    })().catch((e) => gone || onError(e))
    return () => { gone = true }
  }, [gl, scene, camera, files, tier, onStep, onReady, onError])
  return world ? <StreetRenderer tier={tier} world={world} /> : <Wait />
}

// Keeps the canvas from drawing by itself while the scene is prepared.
function Wait() {
  useFrame(() => {}, 1)
  return null
}

// `onReady` hears that the scene can be seen, and answers when the drawing that
// covers it is gone; only then come the buttons.
export function Street({ files, tier, words, start, onStep, onReady, onError }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(VIEWS[start] ? start : 'margem')
  const show = useMemo(() => () => onReady().then(() => setOpen(true)), [onReady])
  return (
    <>
      <Canvas
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={tier === 'low' ? Math.min(window.devicePixelRatio, 1.15) : [1, 1.6]}
        camera={{ near: 0.3, far: 900 }}
        onCreated={({ gl }) => {
          if (tier === 'low') freeOnLeave(gl)
          gl.domElement.addEventListener('webglcontextlost', () => document.hidden || onError(new Error('the graphics card dropped the scene')))
        }}
      >
        <Visitor view={view} />
        <World files={files} tier={tier} onStep={onStep} onReady={show} onError={onError} />
      </Canvas>
      {open && (
        <>
          <nav className="views" aria-label={words.look}>
            {Object.keys(VIEWS).map((id) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{words.views[id]}</button>)}
          </nav>
          <Credits words={words} />
        </>
      )}
    </>
  )
}
