import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OfficePipeline } from '../scene/render/pipeline'
import { office } from '../scene/render/shading'
import { Mirror } from './water'
import { street, sunDirection, sunLight } from './shading'

// How the picture is developed (see scene/render/rooms.js for the terms).
export const LOOK = {
  exposure: 3, key: 0.2, range: new THREE.Vector2(0.9, 1.15), balance: new THREE.Vector3(0.96, 1, 0.84),
  contrast: 1.76, saturation: 1.22, glare: 0.045, vignette: 0.28, grain: 0.01, sharpen: 0.14, density: 0, shutter: 0.5,
}
const MIRROR = { high: 0.62, medium: 0.55, low: 0.4 } // size of the reflected picture

// The rooms' renderer, without what needs a room: no dusty air, no reflections
// marched through the previous frame.
class StreetPipeline extends OfficePipeline {
  constructor(tier) {
    super(tier)
    this.tier = { ...this.tier, air: false, reflections: false }
    this.look = LOOK
  }
}

const frustum = new THREE.Frustum(), projection = new THREE.Matrix4()
function sees(camera, box) {
  camera.updateMatrixWorld()
  return frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(box)
}

export function StreetRenderer({ tier, world }) {
  const pipeline = useMemo(() => new StreetPipeline(tier), [tier])
  const mirror = useMemo(() => new Mirror(MIRROR[tier], world.water, [world.sky, ...world.unmirrored]), [tier, world])
  useEffect(() => () => { pipeline.dispose(); mirror.dispose() }, [pipeline, mirror])
  const sun = useMemo(() => ({ direction: sunDirection, color: sunLight, intensity: 0 }), [])
  const time = useRef(0)
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const river = useMemo(() => new THREE.Box3().setFromObject(world.water), [world])

  useFrame(({ gl, scene, camera }, delta) => {
    if (import.meta.env.DEV && window.__view) { // inspection camera: [position, target, fov]
      const [from, to, fov = 30] = window.__view
      camera.position.set(...from)
      camera.lookAt(...to)
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    const step = Math.min(delta, 0.1) // coming back to the tab must not make the river jump
    time.current += step
    const { temporal } = pipeline.tier
    office.oTraced.value = 0
    office.oGrain.value = 0
    const water = world.water.material.uniforms
    water.time.value = time.current
    if (!still) street.sTime.value = time.current
    water.frame.value = temporal ? pipeline.frame % 64 : 0

    gl.getDrawingBufferSize(pipeline.size2 ??= new THREE.Vector2())
    pipeline.resize(pipeline.size2.x, pipeline.size2.y)
    street.sPixel.value = temporal ? 0 : 0.95 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / pipeline.inner.y * 2
    const near = office.oOcclusionOn.value
    office.oOcclusionOn.value = 0
    office.oTaps.value.set(0, 4)
    // facing the houses, the river is behind: nothing to mirror
    if (sees(camera, river)) mirror.render(gl, scene, camera, pipeline.inner.x, pipeline.inner.y)
    office.oOcclusionOn.value = near
    office.oTaps.value.set(...(temporal ? [7, 11] : [0, 6])) // soft shadows are noisy: they need the frames averaged
    pipeline.render(gl, scene, camera, { delta: step, time: time.current, sun, sunLight: null, haze: null, lamp: null })
    if (import.meta.env.DEV) window.__stats = () => ({ ...pipeline.info, inner: pipeline.inner.toArray(), out: pipeline.size.toArray(), textures: gl.info.memory.textures, programs: gl.info.programs.length })
  }, 1)

  const { gl, scene } = useThree()
  useEffect(() => {
    if (import.meta.env.DEV) window.__street = { gl, scene, pipeline, mirror, world, office, street, LOOK }
  }, [gl, scene, pipeline, mirror, world])
  return null
}
