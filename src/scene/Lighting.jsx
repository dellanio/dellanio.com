import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, useProgress } from '@react-three/drei'
import * as THREE from 'three'
import { timeState, shadowState, lerp, smooth } from './state'
import { LAYOUT } from './layout'
import { WINDOW } from './Room'
import { TrackLights } from './objects/OfficeTrack'
import { atlasTile } from './render/spotShadows'

const DAY_BG = new THREE.Color('#e6d6b8')
const NIGHT_BG = new THREE.Color('#0d0a08')
const DAY_HEMI_SKY = new THREE.Color('#fff4e5')
const NIGHT_HEMI_SKY = new THREE.Color('#9098d8')

const WIN_CENTER = [(WINDOW.x0 + WINDOW.x1) / 2, (WINDOW.y0 + WINDOW.y1) / 2]
// Where the morning sun lands on the floor (just in front of the desk).
export const SUN_SPOT = [-0.73, 0, 2.42]
// Irradiance of the direct morning sun, in the scene's own units. It is nearly white,
// like the office's lamps: the cream walls warm the bounced light enough by themselves.
const SUN = 6.4
// The reading corner's armchair (lounge position): warm side light lands here.
const ARMCHAIR = [-1.33, 0.45, -0.97]
// Mouth of the picture light over the bar's sign (NightWall.jsx).
const SIGN_LAMP = [LAYOUT.nightSign.position[0], LAYOUT.nightSign.position[1] + 0.405, LAYOUT.nightSign.position[2] + 0.2]

// Parallel rays through the actual opening. The walls, sash bars and
// shutters form the mask, so the shadows also line up on raised surfaces.
// Night: warm lamp over the pool table and a picture light on the sign; the
// fluorescent tube over the bar never moves, so it lives in the traced light.
export function Lighting({ low }) {
  const windowSun = useRef()
  const hemi = useRef()
  const poolLamp = useRef()
  const ambient = useRef()
  const cornerLamp = useRef()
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

  // Tiles 0 to 3 of the shared spot shadow map belong to the ceiling track.
  useLayoutEffect(() => {
    const tile = low ? 512 : 1024
    const release = [atlasTile(cornerLamp.current, 4, tile), atlasTile(poolLamp.current, 5, tile)]
    return () => release.forEach((done) => done())
  }, [low])

  const cornerTarget = useMemo(() => new THREE.Object3D(), [])

  // The pool and the pegboard are never lit together. Share the cached
  // spot shadow map and switch targets only when both lights have faded.
  const spotTarget = useMemo(() => new THREE.Object3D(), [])

  const sunTarget = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(...SUN_SPOT)
    return o
  }, [])

  const waited = useRef(0)
  useFrame((_, delta) => {
    if (timeState.t !== timeState.target) settle.current = 3
    const step = Math.min(0.1, delta) * 0.45
    const d = timeState.target - timeState.t
    // The first visit to the other room waits for its materials, up to a limit
    // for slow connections (the furniture then arrives when it can).
    const held = d !== 0 && !timeState.ready[timeState.target > 0.5 ? 'night' : 'day'] && waited.current < 15
    waited.current = held ? waited.current + Math.min(0.1, delta) : d === 0 ? 0 : waited.current
    if (!held) timeState.t += Math.abs(d) < step ? d : Math.sign(d) * step
    const t = timeState.t
    const day = 1 - smooth(t * 2)
    const night = smooth(t * 2 - 1)
    // With the traced light loaded a room needs its real lamps only; until then
    // a plain sky and ambient stand in for everything they bounce.
    windowSun.current.intensity = SUN * day
    hemi.current.intensity = lerp(0.29, 0.72, 1 - t)
    hemi.current.color.lerpColors(DAY_HEMI_SKY, NIGHT_HEMI_SKY, t)
    ambient.current.intensity = lerp(0.068, 0.15, 1 - t)
    // Each of these two lamps serves one fixture by day and another by night.
    const corner = cornerLamp.current
    if (t < 0.5) {
      corner.position.set(ARMCHAIR[0] + 1.9, 2.1, ARMCHAIR[2] + 0.15)
      cornerTarget.position.set(...ARMCHAIR)
      corner.color.set('#ffeace')
      corner.angle = 0.55
      corner.intensity = 5 * day
    } else {
      corner.position.set(...SIGN_LAMP)
      cornerTarget.position.set(SIGN_LAMP[0], SIGN_LAMP[1] - 1, SIGN_LAMP[2] - 0.36)
      corner.color.set('#ffc583')
      corner.angle = 1.12
      corner.intensity = 1.5 * night
    }
    const spot = poolLamp.current
    if (t < 0.5) {
      spot.position.set(-0.055, 2.35, -2.82)
      spotTarget.position.set(...LAYOUT.pegboard.position)
      spot.color.set('#fff3e2')
      spot.intensity = 2.7 * day
      spot.angle = 0.78
      spot.shadow.normalBias = 0.001
    } else {
      spot.position.set(0, 2.15, 0)
      spotTarget.position.set(0, 0, 0)
      spot.color.set('#ffe8bd')
      spot.intensity = 14.5 * night
      spot.angle = 0.94
      spot.shadow.normalBias = 0.004
    }
    scene.background.lerpColors(DAY_BG, NIGHT_BG, t)

    const changing = shadowFrames.current++ < 3 || settle.current > 0 || shadowState.preview || revision.current !== shadowState.revision
    shadowState.preview = false
    if (settle.current > 0) settle.current--
    revision.current = shadowState.revision
    for (const light of [windowSun.current, cornerLamp.current, poolLamp.current]) {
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
      <TrackLights />

      <primitive object={sunTarget} />
      {/* by day the reading corner's lamp, raking across the cream armchair; by
          night the brass picture light over the bar's sign */}
      <primitive object={cornerTarget} />
      <spotLight
        ref={cornerLamp}
        target={cornerTarget}
        penumbra={1}
        decay={1.6}
        distance={5}
        castShadow
        shadow-camera-near={0.05}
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
        color="#fff4e6"
        castShadow
        shadow-mapSize={low ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.009}
        shadow-camera-near={0.3}
      />

      <primitive object={spotTarget} />
      <spotLight
        name="PoolLight"
        ref={poolLamp}
        position={[0, 2.15, 0]}
        angle={0.94}
        penumbra={0.42}
        color="#ffe8bd"
        distance={3.5}
        shadow-camera-near={0.35}
        castShadow
        // small offsets: a normal bias bigger than a ball (2.75 cm) pushed and
        // shrank the balls' shadows into detached crescents
        shadow-bias={-0.0003}
        shadow-normalBias={0.004}
        target={spotTarget}
      />
    </>
  )
}
