import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { Group } from 'three'
import { compileRoom } from '../compileRoom'
import { loadIrradiance } from '../render/irradiance'
import { WallFan } from './LeftWall'
import { preloadRoom, roomModels } from '../Model'
import { shadowState, timeState } from '../state'

const load = { day: () => import('./Office'), night: () => import('./Boteco') }
const rooms = {
  day: lazy(() => load.day()),
  night: lazy(() => load.night()),
}

// The room built behind the current one starts with all its furniture at hand:
// a model that arrived after the materials were built would build its own when
// first drawn, freezing the scene. On a slow connection it stops waiting, and
// the pieces come in as they arrive.
const PATIENCE = 12000
const whole = (mode) => lazy(async () => {
  const [room] = await Promise.all([
    load[mode](),
    Promise.race([roomModels(mode), new Promise((done) => setTimeout(done, PATIENCE))]),
  ])
  return room
})
const nextRooms = { day: whole('day'), night: whole('night') }

function FirstRoom({ Room, mode }) {
  useLayoutEffect(() => { timeState.ready[mode] = true }, [mode]) // Effects builds this one before the page shows it
  return <Room />
}

// The first draw of an object sends its pictures and mesh to the GPU. Morph
// shows each one for a frame while it is still too small to be seen, and the
// shadow maps are redrawn with it: their materials are built on first use too.
async function firstDraw(root) {
  const groups = []
  root.traverse((o) => { if (o.userData.morph) groups.push(o) })
  for (const group of groups) {
    const culled = []
    group.traverse((o) => { if (o.frustumCulled) culled.push(o) })
    for (const o of culled) o.frustumCulled = false
    group.userData.preview = true
    shadowState.preview = true
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    group.userData.preview = false
    for (const o of culled) o.frustumCulled = true
  }
}

function NextRoom({ Room, mode }) {
  const root = useRef()
  const get = useThree(state => state.get)
  useLayoutEffect(() => {
    // The shell has pieces of this room too, hidden so far: the window's glass and shutters.
    const all = new Group()
    all.children.push(root.current)
    get().scene.traverse((o) => { if (o.userData.morph && !o.visible) all.children.push(o) })
    Promise.all([compileRoom(get(), all, 2), loadIrradiance(mode)])
      .then(() => firstDraw(all))
      .catch(error => console.warn('Room precompile failed', error))
      .finally(() => { timeState.ready[mode] = true })
  }, [get, mode])
  return <group ref={root}><Room /></group>
}

// Keep the first room mounted through every morph. The other room gets its
// own Suspense boundary so a slow chunk can never blank the current scene.
export function Objects({ mode, preparing }) {
  const [first] = useState(mode)
  const second = first === 'day' ? 'night' : 'day'
  const Initial = rooms[first]
  const Other = nextRooms[second]
  // Importing Office also constructs its canvas textures: App asks for it when
  // the visitor reaches for the switch or has left the scene alone for a while.
  const [visited, setVisited] = useState(false)
  useEffect(() => {
    if (preparing || mode !== first) setVisited(true)
  }, [mode, first, preparing])
  return (
    <>
      <WallFan />
      <FirstRoom Room={Initial} mode={first} />
      {(visited || mode !== first) && <Suspense fallback={null}><NextRoom Room={Other} mode={second} /></Suspense>}
    </>
  )
}

export function prepareRoom(mode) {
  preloadRoom(mode)
  load[mode]().catch(() => {}) // errors surface through the lazy component
}
