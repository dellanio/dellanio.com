import * as THREE from 'three'

// Pack height in red and perceptual roughness in green (Three's map channels).
// Linear data, with the same UV scale as the corresponding colour artwork.
function surface(size, repeat, sample) {
  const data = new Uint8Array(size * size * 2)
  let seed = 13457
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      const [height, roughness] = sample(x, y, seed / 4294967296 - 0.5)
      const i = 2 * (y * size + x)
      data[i] = height * 255
      data[i + 1] = roughness * 255
    }
  }
  const map = new THREE.DataTexture(data, size, size, THREE.RGFormat)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.repeat.set(...repeat)
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

export const satin = surface(256, [2, 2], (x, y, n) => {
  const grain = Math.sin(y * 1.7 + 2 * Math.cos(x * 0.049) + Math.sin(y * 0.22))
  return [0.5 + 0.1 * grain, 0.74 + 0.09 * grain + 0.19 * n]
})
export const cloth = surface(128, [6, 6], (x, y, n) => [
  0.5 + n * 0.5 + Math.sin((x + y * 0.25) * Math.PI / 2) * 0.13, 0.94 + n * 0.1,
])

// Keep the Blender albedo and normals. Material variants are shared across
// repeated GLBs (both bottle shelves and all six folding chairs).
// OFFICE_* defines add fibres, weave and translucent leaves by day (render/shading.js).
const leaf = { defines: { OFFICE_LEAF: '' } }
const finishes = {
  oak_wood_planks: { roughnessMap: satin, roughness: 0.92, defines: { OFFICE_FIBRE: 'vec3(9.0, 420.0, 420.0)' } },
  black_walnut_veneer_02: { roughnessMap: satin, roughness: 0.65, clearcoat: 0.18, clearcoatRoughness: 0.37, defines: { OFFICE_FIBRE: 'vec3(420.0, 9.0, 420.0)' } },
  walnut_flat: { defines: { OFFICE_FIBRE: 'vec3(420.0, 420.0, 9.0)' } },
  mahogany_flat: { roughness: 0.5, defines: { OFFICE_FIBRE: 'vec3(420.0, 9.0, 420.0)' } },
  chair_fabric: { defines: { OFFICE_WEAVE: '520.0' } },
  potted_plant_01_leaves: leaf, potted_plant_02_leaves: leaf, pothos_leaf: leaf, pothos_leaf_light: leaf,
  dark_wood: { roughnessMap: satin, roughness: 0.63, clearcoat: 0.36, clearcoatRoughness: 0.28 },
  pocket_dark: { color: new THREE.Color('#100d0d'), roughness: 0.97 },
  mint_enamel: { roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.14 },
  case_glass: { roughness: 0.08, opacity: 0.14, clearcoat: 1, clearcoatRoughness: 0.065 },
  jar_glass: { roughness: 0.09, clearcoat: 0.75, clearcoatRoughness: 0.1 },
}
const bottle = { roughness: 0.13, clearcoat: 0.84, clearcoatRoughness: 0.08 }
const variants = new WeakMap()

export function finishMaterial(source, override) {
  const props = override || (source.name.startsWith('bt_') ? bottle : finishes[source.name])
  if (!props) return source
  let cache = variants.get(source)
  if (!cache) variants.set(source, (cache = new WeakMap()))
  if (!cache.has(props)) {
    const physical = props.clearcoat || props.sheen
    const mat = physical ? new THREE.MeshPhysicalMaterial() : source.clone()
    if (physical) {
      THREE.MeshStandardMaterial.prototype.copy.call(mat, source)
      mat.defines.PHYSICAL = ''
    }
    const { defines, ...rest } = props
    Object.assign(mat.defines, defines)
    cache.set(props, Object.assign(mat, rest))
  }
  return cache.get(props)
}
