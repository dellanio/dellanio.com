import React, { Suspense, useContext, useMemo, useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useCursor, useGLTF } from '@react-three/drei'
import { pool } from '../../game/store'
import { MODELS, DRACO } from '../Model'
import { invalidateStaticShadows, timeState } from '../state'
import { Morph, QualityContext } from '../primitives'
import { LAYOUT } from '../layout'
import { rigCaramelo } from './caramelo'
import { advance, call, rest, show } from './dogMoves'

function Caramelo() {
  const { scene } = useGLTF(MODELS.dog, DRACO)
  const low = useContext(QualityContext)
  const { dog, pose } = useMemo(() => rigCaramelo(scene.getObjectByName('dog_body'), !low), [scene, low])
  const moves = useRef(rest())
  const [hovered, setHovered] = React.useState(false)
  useCursor(hovered, 'var(--cursor-hover)', '')

  function wakeUp(event) {
    if (timeState.t !== 1 || pool.playing || event.delta > 4) return
    event.stopPropagation()
    call(moves.current)
  }

  useLayoutEffect(() => {
    show(pose, rest())
    invalidateStaticShadows()
    return () => {
      // Once the next one has been drawn: it takes over this one's programs.
      setTimeout(() => {
        dog.skeleton.dispose()
        dog.traverse((o) => {
          if (!o.isSkinnedMesh) return
          o.geometry.dispose()
          o.material.dispose()
        })
      }, 1000)
    }
  }, [dog, pose])
  useFrame((state, delta) => {
    // Keep the original breathing animation running through every pose.
    const t = (state.clock.elapsedTime * 0.23) % 1
    dog.morphTargetInfluences[0] = t < 0.45 ? Math.sin((t / 0.45) * Math.PI * 0.5) : t < 0.8 ? Math.cos(((t - 0.45) / 0.35) * Math.PI * 0.5) : 0
    if (timeState.t < 1) {
      if (timeState.t === 0) moves.current = rest()
      return
    }
    // Count only visible Boteco time, without skipping a pose on tab resume.
    advance(moves.current, Math.min(delta, 0.1))
    show(pose, moves.current)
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
