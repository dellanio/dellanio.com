import React, { Suspense, useMemo, useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useCursor, useGLTF } from '@react-three/drei'
import { pool } from '../../game/store'
import { MODELS, DRACO } from '../Model'
import { invalidateStaticShadows, timeState } from '../state'
import { Morph } from '../primitives'
import { LAYOUT } from '../layout'
import { lookAround, lookDuration, rigCaramelo } from './caramelo'

function SleepingDog() {
  const { scene } = useGLTF(MODELS.dog, DRACO)
  const { dog, pose } = useMemo(() => rigCaramelo(scene.getObjectByName('dog_body')), [scene])
  const elapsed = useRef(-8)
  const direction = useRef(1)
  const [hovered, setHovered] = React.useState(false)
  useCursor(hovered, 'var(--cursor-hover)', '')

  function wakeUp(event) {
    if (timeState.t !== 1 || pool.playing || event.delta > 4) return
    event.stopPropagation()
    // Skip the sleep timer without restarting a look already in progress.
    if (elapsed.current < 0) elapsed.current = 0
  }

  useLayoutEffect(() => {
    invalidateStaticShadows()
    return () => {
      dog.skeleton.dispose()
      dog.geometry.dispose()
      dog.material.dispose()
    }
  }, [dog])
  useFrame((state, delta) => {
    // Keep the original breathing animation running through every pose.
    const t = (state.clock.elapsedTime * 0.23) % 1
    dog.morphTargetInfluences[0] = t < 0.45 ? Math.sin((t / 0.45) * Math.PI * 0.5) : t < 0.8 ? Math.cos(((t - 0.45) / 0.35) * Math.PI * 0.5) : 0
    if (timeState.t === 0) {
      if (elapsed.current >= 0) pose(0, 0, 0, 0)
      elapsed.current = -8
      return
    }
    if (timeState.t < 1) return
    // Count only visible Boteco time, without skipping a pose on tab resume.
    elapsed.current += Math.min(delta, 0.1)
    if (elapsed.current < 0) return
    lookAround(pose, elapsed.current, direction.current)
    if (elapsed.current >= lookDuration) {
      direction.current *= -1
      elapsed.current = -(35 + 35 * Math.random())
    }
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
      <group userData={{ noMerge: true }}>
        <Suspense fallback={null}>
          <SleepingDog />
        </Suspense>
      </group>
    </Morph>
  )
}
