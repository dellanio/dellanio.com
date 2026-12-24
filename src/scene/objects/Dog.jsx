import React, { Suspense, useContext, useMemo, useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useCursor, useGLTF } from '@react-three/drei'
import { pool } from '../../game/store'
import { MODELS, DRACO } from '../Model'
import { invalidateStaticShadows, smooth, timeState } from '../state'
import { Morph, QualityContext } from '../primitives'
import { LAYOUT } from '../layout'
import { asleep, cycle, live, rigCaramelo, wakeAt } from './caramelo'

function Caramelo() {
  const { scene } = useGLTF(MODELS.dog, DRACO)
  const low = useContext(QualityContext)
  const { dog, pose } = useMemo(() => rigCaramelo(scene.getObjectByName('dog_body'), !low), [scene, low])
  const elapsed = useRef(0)
  const attention = useRef(0)
  const [hovered, setHovered] = React.useState(false)
  useCursor(hovered, 'var(--cursor-hover)', '')

  function wakeUp(event) {
    if (timeState.t !== 1 || pool.playing || event.delta > 4) return
    event.stopPropagation()
    if (asleep(elapsed.current)) elapsed.current = wakeAt
    else attention.current = 1
  }

  useLayoutEffect(() => {
    live(pose, 0, 0)
    invalidateStaticShadows()
    return () => {
      dog.skeleton.dispose()
      dog.traverse((o) => {
        if (!o.isSkinnedMesh) return
        o.geometry.dispose()
        o.material.dispose()
      })
    }
  }, [dog, pose])
  useFrame((state, delta) => {
    // Keep the original breathing animation running through every pose.
    const t = (state.clock.elapsedTime * 0.23) % 1
    dog.morphTargetInfluences[0] = t < 0.45 ? Math.sin((t / 0.45) * Math.PI * 0.5) : t < 0.8 ? Math.cos(((t - 0.45) / 0.35) * Math.PI * 0.5) : 0
    if (timeState.t < 1) {
      if (timeState.t === 0) elapsed.current = 0
      return
    }
    // Count only visible Boteco time, without skipping a pose on tab resume.
    const step = Math.min(delta, 0.1)
    elapsed.current = (elapsed.current + step) % cycle
    attention.current = Math.max(0, attention.current - step / 3.4)
    live(pose, elapsed.current, smooth(Math.min(1, attention.current * 2.2)))
  })
  return (
    <primitive
      object={dog}
      onClick={wakeUp}
      onPointerOver={() => setHovered(timeState.t === 1 && !pool.playing)}
      onPointerOut={() => setHovered(false)}
    />
  )
}

export function Dog() {
  return (
    <Morph phase="night" delay={0.14} {...LAYOUT.dog}>
      <group userData={{ noMerge: true, mover: true, baked: true }}>
        <Suspense fallback={null}>
          <Caramelo />
        </Suspense>
      </group>
    </Morph>
  )
}
