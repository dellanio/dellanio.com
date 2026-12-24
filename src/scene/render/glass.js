import * as THREE from 'three'
import { office } from './shading'

// Glass and what fills it, without Three's transmission pass (which draws the
// whole room a second time). See the end of shading.js for how each one works.

let copy = null
let taken = -1
// Runs before each solid piece is drawn: the first of the frame keeps a copy of
// everything opaque behind it. Phones skip it and see the room's reflection map.
function lookBehind(gl) {
  const target = gl.getRenderTarget()
  if (!target?.behindGlass) { office.oBehindOn.value = 0; return }
  if (taken !== gl.info.render.frame) {
    taken = gl.info.render.frame
    if (copy?.image.width !== target.width || copy?.image.height !== target.height) {
      copy?.dispose()
      copy = new THREE.FramebufferTexture(target.width, target.height)
      copy.type = THREE.HalfFloatType
      copy.minFilter = copy.magFilter = THREE.LinearFilter
      office.oBehind.value = copy
    }
    gl.copyFramebufferToTexture(copy)
  }
  office.oBehindOn.value = 1
}

// `fog` whitens the glass (a map's alpha says where).
export function wallGlass({ tint = '#e9f2ef', fog = 0, ...props } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: tint, opacity: fog, roughness: 0.03, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...props,
  })
  m.defines.GLASS_WALL = ''
  return m
}

// `tint` is what is left of white light after 2.5 cm of it.
export function solidGlass({ tint = '#f4faf8', beyond = 0.45, ...props } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.03, transparent: true, blending: THREE.NoBlending, ...props })
  m.defines.GLASS_SOLID = beyond.toFixed(3)
  return m
}

// One mesh of solid glass; it stands on its own axis, so it must not be merged.
export const seeThrough = { onBeforeRender: lookBehind, renderOrder: 1, userData: { noMerge: true } }
