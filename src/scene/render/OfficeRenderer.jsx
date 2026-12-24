import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { shadowState, timeState, smooth } from '../state'
import { OfficePipeline } from './pipeline'
import { RoomProbe } from './probe'
import { office } from './shading'
import { bounced, showIrradiance } from './irradiance'
import { ROOMS, roomAt, lookAt } from './rooms'

// Nearest first, so that what is hidden is never shaded: here a pixel costs far
// more than a change of material, which is what Three sorts by. The room itself
// goes last.
const middle = new THREE.Vector3()
function nearestFirst(gl, eye) {
  let frame = -1
  const seen = new WeakMap()
  const distance = ({ object }) => {
    let d = seen.get(object)
    if (!d) seen.set(object, (d = { frame: -1, value: 0 }))
    if (d.frame !== frame) {
      d.frame = frame
      const { geometry, matrixWorld } = object
      if (!geometry.boundingSphere) geometry.computeBoundingSphere()
      const { center, radius } = geometry.boundingSphere
      const size = radius * matrixWorld.getMaxScaleOnAxis()
      d.value = size > 3 ? 1000 + size : middle.copy(center).applyMatrix4(matrixWorld).distanceToSquared(eye)
    }
    return d.value
  }
  gl.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || distance(a) - distance(b) || a.id - b.id)
  return () => { frame++ }
}

// Draws both rooms: traced light, reflections and the picture's development.
export function OfficeRenderer({ tier }) {
  const { gl, scene } = useThree()
  const pipeline = useMemo(() => new OfficePipeline(tier), [tier])
  useEffect(() => () => pipeline.dispose(), [pipeline])
  const probe = useMemo(() => new RoomProbe(gl), [gl])
  useEffect(() => () => probe.dispose(), [probe])
  const state = useRef({ day: { revision: -1 }, night: { revision: -1 } }).current
  const sun = useMemo(() => ({ direction: new THREE.Vector3(), color: new THREE.Vector3(), intensity: 0 }), [])
  const haze = useMemo(() => new THREE.Vector3(), [])
  const eye = useMemo(() => new THREE.Vector3(), [])
  const moved = useMemo(() => nearestFirst(gl, eye), [gl, eye])
  useEffect(() => () => gl.setOpaqueSort(null), [gl])

  useFrame(({ gl, scene, camera, clock }, delta) => {
    if (import.meta.env.DEV && window.__view) { // inspection camera: [position, target, fov]
      const [from, to, fov = 30] = window.__view
      camera.position.set(...from)
      camera.lookAt(...to)
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    const t = timeState.t
    const room = roomAt(t)
    const settings = ROOMS[room]
    // Both rooms are at their dimmest halfway through the switch: everything
    // that belongs to one of them changes over there.
    const level = room === 'day' ? 1 - smooth(t * 2) : smooth(t * 2 - 1)
    showIrradiance(room)
    office.oTraced.value = bounced.ready ? 1 : 0
    office.oLevel.value = 0.08 + 0.92 * level
    office.oGrain.value = 1
    office.oWorn.value = room === 'night' ? 1 : 0
    office.oSpotSoft.value = settings.lamps
    // soft shadows are noisy, so they need the frames to be averaged
    office.oTaps.value.set(...(pipeline.tier.temporal ? [7, 11] : [0, 6]))
    office.oProbePos.value.set(...settings.probe.at)
    // Capture when the room is ready, again as late models land, and twice in
    // a row so the reflections contain reflections.
    const now = performance.now()
    const mine = state[room]
    if ((t === 0 || t === 1) && bounced.ready) {
      if (mine.revision !== shadowState.revision) {
        mine.revision = shadowState.revision
        mine.passes = 2
        mine.at = mine.map ? now + 350 : now
      }
      if (mine.passes > 0 && now >= mine.at) {
        mine.since ??= now
        mine.map = probe.capture(gl, scene, room)
        mine.passes--
        mine.at = now + 120
      }
    }
    if (!state.plain) state.plain = scene.environment
    const captured = mine.map && bounced.ready
    scene.environment = captured ? mine.map : state.plain
    scene.environmentIntensity = captured ? office.oLevel.value * Math.min(1, 0.3 + (now - mine.since) / 900) : 0.215 + 0.2 * (1 - t)

    let light = null
    scene.traverseVisible((o) => { if (o.isDirectionalLight) light = o })
    if (light) {
      sun.direction.setFromMatrixPosition(light.matrixWorld).sub(haze.setFromMatrixPosition(light.target.matrixWorld)).normalize()
      sun.intensity = light.intensity
      sun.color.setFromColor(light.color).multiplyScalar(light.intensity)
    }
    haze.copy(settings.haze).multiplyScalar(level)
    eye.setFromMatrixPosition(camera.matrixWorld)
    moved()
    pipeline.look = lookAt(t)
    pipeline.render(gl, scene, camera, { delta, time: clock.elapsedTime, sun, sunLight: light, haze, lamp: scene.getObjectByName('PoolLight') })
    if (import.meta.env.DEV) window.__stats = () => ({ ...pipeline.info, inner: pipeline.inner.toArray(), out: pipeline.size.toArray(), textures: gl.info.memory.textures, programs: gl.info.programs.length })
  }, 1)

  useEffect(() => {
    if (!import.meta.env.DEV) return
    window.__office = { ROOMS, pipeline, probe, office, scene, gl, bounced, shadowState, timeState }
    if (new URLSearchParams(location.search).has('bake')) {
      window.__bake = (options) => import('./bake/bake').then((m) => m.bake(gl, scene, { room: roomAt(timeState.t), ...options }))
    }
  }, [pipeline, probe, gl, scene])
  return null
}
