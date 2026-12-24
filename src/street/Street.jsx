import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { warmPasses } from '../scene/render/pipeline'
import { compileRoom } from '../scene/compileRoom'
import { office } from '../scene/render/shading'
import { loadStreet } from './assets'
import { dress } from './materials'
import { buildSky, buildEnvironment } from './sky'
import { buildWater } from './water'
import { buildPlants } from './plants'
import { sunDirection, sunLight } from './shading'
import { StreetRenderer } from './StreetRenderer'

const params = new URLSearchParams(location.search)
const TIER = ['low', 'medium', 'high'].includes(params.get('quality')) ? params.get('quality')
  : matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'low' : 'high'

// Where the visitor may stand: eye, what it looks at, and height of the view in
// degrees on a wide screen. Upright screens keep `span`, the width in degrees.
const VIEWS = {
  margem: { label: 'Da outra margem', from: [-1, 1.9, 143.4], to: [-1, 8.6, 0], fov: 19, span: 24, turn: 0.35 },
  frente: { label: 'De frente', from: [-1.2, 1.65, 20.6], to: [-1.2, 5.9, 0], fov: 44, span: 50, turn: 1.5 },
  longo: { label: 'Ao longo da rua', from: [-33, 1.65, 20.6], to: [8, 4.1, 5.2], fov: 38, span: 44, turn: 1.5 },
}
const SHADOW = { x: 74, y: 21, near: 1, far: 260 } // half width and height of the sun's view, and its depth

function build(assets, tier, gl) {
  const root = new THREE.Group()
  for (const name of ['casa5', 'casa6', 'casa7', 'rua', 'vizinhas']) root.add(dress(assets.scenes[name], name, assets))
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

function World({ assets, tier, onReady, onError }) {
  const { gl, scene, camera } = useThree()
  const world = useMemo(() => build(assets, tier, gl), [assets, tier, gl])
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let gone = false
    scene.environment = world.environment
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true // nothing that casts a shadow moves
    Promise.all([compileRoom({ gl, scene, camera }), warmPasses(gl, tier)]).then(() => {
      if (gone) return
      setReady(true)
      requestAnimationFrame(() => requestAnimationFrame(onReady))
    }, onError)
    return () => { gone = true }
  }, [gl, scene, camera, world, tier, onReady, onError])
  return (
    <>
      <primitive object={world.root} />
      {ready ? <StreetRenderer tier={tier} world={world} /> : <Wait />}
    </>
  )
}

// Keeps the canvas from drawing by itself while the programs compile.
function Wait() {
  useFrame(() => {}, 1)
  return null
}

export function Street() {
  const [assets, setAssets] = useState(null)
  const [problem, setProblem] = useState(null)
  const [ready, setReady] = useState(false)
  const [view, setView] = useState(VIEWS[params.get('vista')] ? params.get('vista') : 'margem')
  const show = useMemo(() => () => setReady(true), [])
  const fail = useMemo(() => (e) => { console.error(e); setProblem(e.message) }, [])
  useEffect(() => { loadStreet().then(setAssets, fail) }, [fail])
  return (
    <>
      {assets && !problem && (
        <Canvas
          gl={{ antialias: false, powerPreference: 'high-performance' }}
          shadows={{ type: THREE.PCFSoftShadowMap }}
          dpr={TIER === 'low' ? Math.min(window.devicePixelRatio, 1.15) : [1, 1.6]}
          camera={{ near: 0.3, far: 900 }}
        >
          <Visitor view={view} />
          <World assets={assets} tier={TIER} onReady={show} onError={fail} />
        </Canvas>
      )}
      <div className={`note${ready && !problem ? ' gone' : ''}`} role="status">{problem ?? 'Carregando a rua…'}</div>
      {ready && !problem && (
        <nav className="views" aria-label="De onde olhar">
          {Object.entries(VIEWS).map(([id, { label }]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
        </nav>
      )}
    </>
  )
}
