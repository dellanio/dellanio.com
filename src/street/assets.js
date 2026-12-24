import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'

const MODELS = {
  casa5: new URL('./models/casa5.glb', import.meta.url).href,
  casa6: new URL('./models/casa6.glb', import.meta.url).href,
  casa7: new URL('./models/casa7.glb', import.meta.url).href,
  casa8: new URL('./models/casa8.glb', import.meta.url).href,
  casa9: new URL('./models/casa9.glb', import.meta.url).href,
  casa10: new URL('./models/casa10.glb', import.meta.url).href,
  casa11: new URL('./models/casa11.glb', import.meta.url).href,
  casa12: new URL('./models/casa12.glb', import.meta.url).href,
  casa4: new URL('./models/casa4.glb', import.meta.url).href,
  casa3: new URL('./models/casa3.glb', import.meta.url).href,
  casa2: new URL('./models/casa2.glb', import.meta.url).href,
  casa1: new URL('./models/casa1.glb', import.meta.url).href,
  rua: new URL('./models/rua.glb', import.meta.url).href,
  vizinhas: new URL('./models/vizinhas.glb', import.meta.url).href,
}
const PAIRS = {
  stucco: [new URL('./maps/stucco.webp', import.meta.url).href, new URL('./maps/stucco_relief.jpg', import.meta.url).href],
  wood: [new URL('./maps/wood.webp', import.meta.url).href, new URL('./maps/wood_relief.jpg', import.meta.url).href],
  tile: [new URL('./maps/tile.webp', import.meta.url).href, new URL('./maps/tile_relief.jpg', import.meta.url).href],
  azulejo: [new URL('./maps/azulejo.webp', import.meta.url).href, new URL('./maps/azulejo_relief.jpg', import.meta.url).href],
  losango: [new URL('./maps/losango.webp', import.meta.url).href, new URL('./maps/losango_relief.jpg', import.meta.url).href],
  concrete: [new URL('./maps/concrete.webp', import.meta.url).href, new URL('./maps/concrete_relief.jpg', import.meta.url).href],
  asphalt: [new URL('./maps/asphalt.webp', import.meta.url).href, new URL('./maps/asphalt_relief.jpg', import.meta.url).href],
  earth: [new URL('./maps/earth.webp', import.meta.url).href, new URL('./maps/earth_relief.jpg', import.meta.url).href],
  bank: [new URL('./maps/bank.webp', import.meta.url).href, new URL('./maps/bank_relief.jpg', import.meta.url).href],
}
const SINGLE = {
  casa5_wear: new URL('./maps/casa5_wear.webp', import.meta.url).href,
  casa6_wear: new URL('./maps/casa6_wear.webp', import.meta.url).href,
  casa7_wear: new URL('./maps/casa7_wear.webp', import.meta.url).href,
  casa8_wear: new URL('./maps/casa8_wear.webp', import.meta.url).href,
  casa9_wear: new URL('./maps/casa9_wear.webp', import.meta.url).href,
  casa10_wear: new URL('./maps/casa10_wear.webp', import.meta.url).href,
  casa11_wear: new URL('./maps/casa11_wear.webp', import.meta.url).href,
  casa12_wear: new URL('./maps/casa12_wear.webp', import.meta.url).href,
  casa4_wear: new URL('./maps/casa4_wear.webp', import.meta.url).href,
  casa3_wear: new URL('./maps/casa3_wear.webp', import.meta.url).href,
  casa2_wear: new URL('./maps/casa2_wear.webp', import.meta.url).href,
  casa1_wear: new URL('./maps/casa1_wear.webp', import.meta.url).href,
  sky: new URL('./maps/sky.webp', import.meta.url).href,
  window: new URL('./maps/window.webp', import.meta.url).href,
  ripples: new URL('./maps/ripples.webp', import.meta.url).href,
}

export class MissingFile extends Error {
  constructor(url) {
    super(`Não consegui carregar: ${decodeURIComponent(url.split('/').pop().split('?')[0])}`)
  }
}

// Fetches everything the street needs. The first file that fails is named.
export async function loadStreet() {
  const pictures = new THREE.TextureLoader()
  const picture = (url, { colour = false, repeat = true } = {}) => pictures.loadAsync(url).then((t) => {
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (colour) t.colorSpace = THREE.SRGBColorSpace
    return t
  }, () => { throw new MissingFile(url) })
  const draco = new DRACOLoader().setDecoderPath('/draco/')
  const models = new GLTFLoader().setDRACOLoader(draco)
  const model = (url) => models.loadAsync(url).then((g) => g.scene, () => { throw new MissingFile(url) })
  const all = async (list, load) => Object.fromEntries(await Promise.all(Object.entries(list).map(async ([k, v]) => [k, await load(v, k)])))
  try {
    const [scenes, pairs, single] = await Promise.all([
      all(MODELS, model),
      all(PAIRS, ([map, relief]) => Promise.all([picture(map, { colour: true }), picture(relief)])),
      all(SINGLE, (url, k) => picture(url, { repeat: !k.endsWith('_wear') })),
    ])
    single.sky.wrapT = THREE.ClampToEdgeWrapping
    single.sky.anisotropy = 1
    Object.assign(single.window, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 1, generateMipmaps: false, minFilter: THREE.LinearFilter })
    single.ripples.anisotropy = 16
    return { scenes, pairs, ...single }
  } finally {
    draco.dispose()
  }
}
