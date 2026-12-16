import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { compileRoom } from '../compileRoom'
import { WallFan } from './LeftWall'
import { ReadingLamp } from './AccentLights'
import { preloadRoom } from '../Model'

const load = { day: () => import('./Office'), night: () => import('./Boteco') }
const rooms = {
  day: lazy(() => load.day()),
  night: lazy(() => load.night()),
}

function NextRoom({ Room }) {
  const root = useRef()
  const get = useThree(state => state.get)
  useLayoutEffect(() => {
    compileRoom(get(), root.current).catch(error => console.warn('Room precompile failed', error))
  }, [get])
  return <group ref={root}><Room /></group>
}

// Keep the first room mounted through every morph. The other room gets its
// own Suspense boundary so a slow chunk can never blank the current scene.
export function Objects({ mode, preparing }) {
  const [first] = useState(mode)
  const second = first === 'day' ? 'night' : 'day'
  const Initial = rooms[first]
  const Other = rooms[second]
  // Importing Office also constructs its canvas textures. Wait for toggle
  // intent instead of running that work on a timer during a game.
  const [visited, setVisited] = useState(false)
  useEffect(() => {
    if (preparing || mode !== first) setVisited(true)
  }, [mode, first, preparing])
  return (
    <>
      <WallFan />
      <ReadingLamp />
      <Initial />
      {(visited || mode !== first) && <Suspense fallback={null}><NextRoom Room={Other} /></Suspense>}
    </>
  )
}

export function prepareRoom(mode) {
  preloadRoom(mode)
  load[mode]().catch(() => {}) // errors surface through the lazy component
}
