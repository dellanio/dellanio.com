import React, { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, useProgress } from '@react-three/drei'
import * as THREE from 'three'
import { timeState, shadowState, lerp, smooth } from './state'
import { LAYOUT } from './layout'
import { WINDOW } from './Room'
import { OfficeTrack } from './objects/OfficeTrack'
import { nightLampPosition } from './objects/AccentLights'

const DAY_BG = new THREE.Color('#e6d6b8')
const NIGHT_BG = new THREE.Color('#0d0a08')
const DAY_HEMI_SKY = new THREE.Color('#fff4e5')
const NIGHT_HEMI_SKY = new THREE.Color('#9098d8')

const WIN_CENTER = [(WINDOW.x0 + WINDOW.x1) / 2, (WINDOW.y0 + WINDOW.y1) / 2]
// Where the morning sun lands on the floor (just in front of the desk).
export const SUN_SPOT = [-0.73, 0, 2.42]
// The reading corner's armchair (lounge position): warm side light lands here.
const ARMCHAIR = [-1.33, 0.45, -0.97]

// Parallel rays through the actual opening. The walls, sash bars and
// shutters form the mask, so the shadows also line up on raised surfaces.
// Night: warm lamp over the pool table, fluorescent tube over the bar.
export function Lighting({ low }) {
  const practical = useRef()
  const windowSun = useRef()
  const hemi = useRef()
  const poolLamp = useRef()
  const barTube = useRef()
  const shelfGlow = useRef()
  const fill = useRef()
  const ambient = useRef()
  const armchairGlow = useRef()
  const { scene } = useThree()
  if (!scene.background) scene.background = DAY_BG.clone()

  // The room is static, so shadow maps are only redrawn while something changes:
  // the first frames after (re)mount and during the day/night transition.
  const active = useProgress((s) => s.active)
  const shadowFrames = useRef(0)
  useEffect(() => {
    shadowFrames.current = 0
  }, [low, active])
  // A long first frame of the switch can carry t straight to its end, so the
  // maps keep redrawing for a few frames after it settles (else the pool lamp
  // could be left with a map it never drew: a dark patch on the table).
  const settle = useRef(0)
  const revision = useRef(-1)

  const armchairTarget = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(...ARMCHAIR)
    return o
  }, [])

  // The pool and the pegboard are never lit together. Share the cached
  // spot shadow map and switch targets only when both lights have faded.
  const spotTarget = useMemo(() => new THREE.Object3D(), [])

  const sunTarget = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(...SUN_SPOT)
    return o
  }, [])

  useFrame((_, delta) => {
    if (timeState.t !== timeState.target) settle.current = 3
    const step = Math.min(0.1, delta) * 0.45
    const d = timeState.target - timeState.t
    timeState.t += Math.abs(d) < step ? d : Math.sign(d) * step
    const t = timeState.t
    const day = 1 - smooth(t * 2)
    const night = smooth(t * 2 - 1)

    // Reuse the same light slot across modes to avoid a shader recompile.
    const lamp = practical.current
    if (t < 0.5) {
      lamp.position.set(1.85, 2.04, -3.22)
      lamp.color.set('#fff5e9')
      lamp.intensity = 5.8 * day
    } else {
      lamp.position.set(3.19, 0.81, 0.65)
      lamp.color.set('#ffc381')
      lamp.intensity = 1.05 * night
    }
    windowSun.current.intensity = 5.6 * day
    const reading = armchairGlow.current
    if (t < 0.5) {
      reading.position.set(ARMCHAIR[0] + 1.9, 2.1, ARMCHAIR[2] + 0.15)
      armchairTarget.position.set(...ARMCHAIR)
      reading.angle = 0.55
      reading.intensity = 21 * day
    } else {
      // At night reuse the reading corner's existing spot over the near table.
      reading.position.copy(nightLampPosition)
      armchairTarget.position.set(-1.66, 0.65, -2)
      reading.angle = 0.96
      reading.intensity = 2.1 * night
    }
    hemi.current.intensity = lerp(0.29, 0.72, 1 - t)
    hemi.current.color.lerpColors(DAY_HEMI_SKY, NIGHT_HEMI_SKY, t)
    ambient.current.intensity = lerp(0.068, 0.15, 1 - t)
    scene.environmentIntensity = lerp(0.215, 0.43, 1 - t)
    const spot = poolLamp.current
    if (t < 0.5) {
      spot.position.set(-0.055, 2.35, -2.82)
      spotTarget.position.set(...LAYOUT.pegboard.position)
      spot.intensity = 6.8 * day
      spot.angle = 0.78
      spot.shadow.normalBias = 0.001
    } else {
      spot.position.set(0, 2.15, 0)
      spotTarget.position.set(0, 0, 0)
      spot.intensity = 14.5 * night
      spot.angle = 0.94
      spot.shadow.normalBias = 0.004
    }
    barTube.current.intensity = 5.2 * night
    shelfGlow.current.intensity = 1.65 * night
    fill.current.intensity = 6.3 * night
    scene.background.lerpColors(DAY_BG, NIGHT_BG, t)

    const changing = shadowFrames.current++ < 3 || settle.current > 0 || revision.current !== shadowState.revision
    if (settle.current > 0) settle.current--
    revision.current = shadowState.revision
    for (const light of [windowSun.current, armchairGlow.current, poolLamp.current]) {
      light.shadow.autoUpdate = false
      if (changing && light.intensity > 0) light.shadow.needsUpdate = true
    }
    // balls rolling or the cue moving: keep the lamp's shadows following them
    if (shadowState.pool > 0) {
      shadowState.pool--
      if (poolLamp.current.intensity > 0) poolLamp.current.shadow.needsUpdate = true
    }
  })

  return (
    <>
      {/* soft image-based fill + reflections: a warm ceiling panel and the bright window */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={1.2} color="#fff1dc" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#ffe6bf" position={[1.7, 2, -6]} scale={[3, 2, 1]} />
        {/* Narrow sources read as strip highlights on enamel, glass and billiard balls. */}
        <Lightformer form="rect" intensity={7} color="#fff3d5" position={[0, 3, 0]} rotation-x={Math.PI / 2} scale={[0.36, 2.3, 1]} />
        <Lightformer form="rect" intensity={3.6} color="#deefff" position={[-4, 1, 1]} rotation-y={Math.PI / 2} scale={[0.55, 3.2, 1]} />
        <Lightformer form="rect" intensity={0.4} color="#c8d8ff" position={[6, 2, 4]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
      </Environment>
      <hemisphereLight ref={hemi} args={['#fff4e5', '#8a6a4a', 1.0]} />
      <ambientLight ref={ambient} color="#ffe9c8" intensity={0.35} />
      <pointLight ref={practical} distance={5} decay={2} />
      <OfficeTrack />

      <primitive object={sunTarget} />
      {/* soft afternoon light raking across the cream armchair, as in the
          office reference: wide penumbra, its shadow drawn once like the others */}
      <primitive object={armchairTarget} />
      <spotLight
        ref={armchairGlow}
        position={[ARMCHAIR[0] + 1.9, 2.1, ARMCHAIR[2] + 0.15]}
        target={armchairTarget}
        angle={0.55}
        penumbra={1}
        decay={1.6}
        distance={5}
        color="#ffd9a8"
        castShadow
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <directionalLight
        key={`windowSun-${low}`}
        ref={windowSun}
        position={[2 * WIN_CENTER[0] - SUN_SPOT[0], 2 * WIN_CENTER[1], -9 - SUN_SPOT[2]]}
        target={sunTarget}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={4.8}
        shadow-camera-bottom={-2.4}
        shadow-camera-far={24}
        color="#ffe1ae"
        castShadow
        shadow-mapSize={low ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.009}
        shadow-camera-near={0.3}
      />

      <primitive object={spotTarget} />
      <spotLight
        key={`lamp-${low}`}
        ref={poolLamp}
        position={[0, 2.15, 0]}
        angle={0.94}
        penumbra={0.42}
        color="#ffe8bd"
        distance={3.5}
        shadow-camera-near={0.35}
        castShadow
        shadow-mapSize={low ? [512, 512] : [1024, 1024]}
        // small offsets: a normal bias bigger than a ball (2.75 cm) pushed and
        // shrank the balls' shadows into detached crescents
        shadow-bias={-0.0003}
        shadow-normalBias={0.004}
        target={spotTarget}
      />
      <pointLight ref={barTube} position={[3.68, 2.72, 0.2]} color="#ffdfae" distance={4.8} />
      {/* the warm tube over the bottles lights just its own corner */}
      <pointLight ref={shelfGlow} position={[4.2, 2.95, 0.75]} color="#ffc27a" distance={2.2} decay={2} />
      <pointLight ref={fill} position={[-0.5, 2.5, -2.72]} color="#ffbd78" distance={4.8} />
    </>
  )
}
