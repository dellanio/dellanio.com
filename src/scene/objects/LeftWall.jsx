import React, { Suspense, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { MODELS, DRACO } from '../Model'
import { useFrame } from '@react-three/fiber'
import { Box, Panel, Morph } from '../primitives'
import { LAYOUT } from '../layout'
import { wallSignTexture, woodTexture, calendarTexture } from '../textures'
import { timeState, lerp } from '../state'

// Fixtures on the back wall, left of the window.

// Oscillating wall fan (Blender model with articulated head and blades).
// Idle in the morning, spinning in the boteco.
function FanModel() {
  const { scene } = useGLTF(MODELS.wallFan, DRACO)
  const { root, head, blades } = useMemo(() => {
    const root = scene.clone(true)
    root.userData.noMerge = true // head and blades animate; the enclosing Morph must not bake them
    root.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    return { root, head: root.getObjectByName('fan_head'), blades: root.getObjectByName('fan_blades') }
  }, [scene])
  useFrame((state, delta) => {
    const t = timeState.t
    blades.rotation.z += delta * lerp(0.3, 5.6, t)
    head.rotation.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.5 * t
  })
  return <primitive object={root} />
}

export function WallFan() {
  return (
    <>
      <Morph phase="night" delay={0.04} {...LAYOUT.fan}>
        <Suspense fallback={null}>
          <FanModel />
        </Suspense>
      </Morph>
      <Morph phase="day" delay={0.04} {...LAYOUT.dayFan}>
        <Suspense fallback={null}>
          <FanModel />
        </Suspense>
      </Morph>
    </>
  )
}

// Office only: at night the photo calendar (NightPoster) hangs in this spot.
export function Calendar() {
  return (
    <Morph phase="day" delay={0.05} {...LAYOUT.dayCalendar}>
      <Panel size={[0.4, 0.53]} map={calendarTexture()} />
    </Morph>
  )
}

export { Pegboard } from './Pegboard'

export function DaySign() {
  return (
    <Morph phase="day" delay={0.14} {...LAYOUT.daySign}>
      {/* cream board in a walnut frame */}
      <Box size={[1.56, 0.4, 0.02]} position={[0, 0, 0.01]} color="#ece6d6" />
      <Panel size={[1.5, 0.375]} map={wallSignTexture()} position={[0, 0, 0.021]} />
      {[
        [[1.62, 0.035, 0.035], [0, 0.2175, 0.018]],
        [[1.62, 0.035, 0.035], [0, -0.2175, 0.018]],
        [[0.035, 0.47, 0.035], [-0.7925, 0, 0.018]],
        [[0.035, 0.47, 0.035], [0.7925, 0, 0.018]],
      ].map(([size, position], i) => (
        <Box key={i} size={size} position={position}>
          <meshStandardMaterial map={woodTexture()} color="#f3c9a0" roughness={0.5} />
        </Box>
      ))}
    </Morph>
  )
}
