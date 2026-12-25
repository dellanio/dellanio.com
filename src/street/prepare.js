import * as THREE from 'three'
import { compileRoom } from '../scene/compileRoom'
import { warmPasses } from '../scene/render/pipeline'

// Hands the scene to the graphics card in small helpings, while the drawing of
// the row is still on the screen. In one go it would hold the page, and the
// drawing with it, for as long as all of it takes.
const frame = () => new Promise(requestAnimationFrame)

// Until the card is done with what it was given: only then it has time for the page.
export async function done(gl) {
  const c = gl.getContext(), sync = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0), limit = performance.now() + 4000
  c.flush()
  do await frame()
  while (!c.isContextLost() && c.getSyncParameter(sync, c.SYNC_STATUS) !== c.SIGNALED && performance.now() < limit)
  c.deleteSync(sync)
}

const texturesOf = ({ pairs, scenes, ...single }) => [...Object.values(pairs).flat(), ...Object.values(single)]

// `build` makes the world out of the assets; `onStep` hears how much is done, from 0 to 1.
export async function prepare({ gl, scene, camera, tier, assets, build, onStep }) {
  const textures = texturesOf(assets)
  for (const [i, t] of textures.entries()) {
    gl.initTexture(t)
    t.image.close?.() // the card has its copy
    await done(gl)
    onStep(0.35 * (i + 1) / textures.length)
  }

  const world = build()
  scene.environment = world.environment
  scene.add(world.root)
  const parts = [...world.root.children], bodies = parts.filter((o) => !o.isLight && !(o.type === 'Object3D' && !o.children.length))
  let linked = 0
  const jobs = [warmPasses(gl, tier)]
  for (const part of bodies) {
    jobs.push(compileRoom({ gl, scene, camera }, part, 4))
    await done(gl)
  }
  await Promise.all(jobs.map((job) => job.then(() => onStep(0.35 + 0.35 * ++linked / jobs.length))))

  // Each part once, very small: that sends its shape. Also what this view leaves
  // out, or turning the head would stumble on it.
  const small = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }), culled = []
  world.root.traverse((o) => { if (o.isMesh && o.frustumCulled) culled.push(o) })
  for (const o of culled) o.frustumCulled = false
  for (const o of bodies) o.visible = false
  gl.shadowMap.autoUpdate = false // nothing that casts a shadow moves
  for (const [i, o] of bodies.entries()) {
    o.visible = true
    gl.shadowMap.needsUpdate = i === 0
    gl.setRenderTarget(small)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    o.visible = false
    await done(gl)
    onStep(0.7 + 0.2 * (i + 1) / bodies.length)
  }
  for (const o of bodies) o.visible = true
  for (const o of culled) o.frustumCulled = true
  small.dispose()
  gl.shadowMap.needsUpdate = true
  return world
}

// The first whole pictures: the exposure settles in them.
export async function settle(gl, pictures = 12) {
  for (let i = 0, limit = performance.now() + 1500; i < pictures && performance.now() < limit; i++) await frame()
  await done(gl)
}
