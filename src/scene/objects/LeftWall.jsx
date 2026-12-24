import React, { Suspense, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { MODELS, DRACO } from '../Model'
import { useFrame } from '@react-three/fiber'
import { Panel, Morph } from '../primitives'
import { LAYOUT } from '../layout'
import { calendarTexture } from '../textures'
import { timeState, lerp } from '../state'

// Fixtures on the back wall, left of the window.

// Oscillating wall fan (Blender model with articulated head and blades).
// The office has its own smaller fan in StudioFan.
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
    <Morph phase="night" delay={0.04} {...LAYOUT.fan}>
      <Suspense fallback={null}>
        <FanModel />
      </Suspense>
    </Morph>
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
