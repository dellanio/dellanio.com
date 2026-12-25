import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'

// Whether this browser unpacks pictures away from the page, the way up that
// WebGL wants them. Some older ones do it but leave them upside down.
async function unpacksApart() {
  try {
    const test = new ImageData(1, 2)
    test.data.set([255, 0, 0, 255, 0, 0, 255, 255])
    const picture = await createImageBitmap(test, { imageOrientation: 'flipY' })
    const c = Object.assign(document.createElement('canvas'), { width: 1, height: 2 }).getContext('2d')
    c.drawImage(picture, 0, 0)
    return c.getImageData(0, 0, 1, 1).data[2] === 255
  } catch {
    return false
  }
}

function pictureLoader(apart) {
  if (apart) {
    return async (file) => {
      const t = new THREE.Texture(await createImageBitmap(file, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
      t.flipY = false
      t.needsUpdate = true
      return t
    }
  }
  const pictures = new THREE.TextureLoader()
  return async (file) => {
    const url = URL.createObjectURL(file)
    try {
      return await pictures.loadAsync(url)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

// Turns the files (list.js) into models and textures: of the street, or of what comes later (north.js).
export async function openStreet(files) {
  const load = pictureLoader(await unpacksApart())
  const picture = async (name, { colour = false, repeat = true } = {}) => {
    const t = await load(files.get(name))
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (colour) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const names = [...files.keys()], ending = (end) => names.filter((n) => n.endsWith(end)).map((n) => n.slice(0, -end.length))
  const all = async (list, open) => Object.fromEntries(await Promise.all(list.map(async (name) => [name, await open(name)])))
  const draco = new DRACOLoader().setDecoderPath(`${import.meta.env.BASE_URL}draco/`)
  const models = new GLTFLoader().setDRACOLoader(draco)
  try {
    const [scenes, pairs, wears, single] = await Promise.all([
      all(ending('.glb'), async (n) => (await models.parseAsync(await files.get(`${n}.glb`).arrayBuffer(), '')).scene),
      all(ending('_relief.jpg'), (n) => Promise.all([picture(`${n}.webp`, { colour: true }), picture(`${n}_relief.jpg`)])),
      all(ending('_wear.webp').map((n) => `${n}_wear`), (n) => picture(`${n}.webp`, { repeat: false })),
      all(['sky', 'window', 'ripples', 'leaves'].filter((n) => files.has(`${n}.webp`)), (n) => picture(`${n}.webp`, n === 'leaves' ? { colour: true, repeat: false } : {})),
    ])
    if (!single.sky) return { scenes, ...wears }
    single.sky.wrapT = THREE.ClampToEdgeWrapping
    single.sky.anisotropy = 1
    Object.assign(single.window, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 1, generateMipmaps: false, minFilter: THREE.LinearFilter })
    single.ripples.anisotropy = 16
    return { scenes, pairs, ...wears, ...single }
  } finally {
    draco.dispose()
  }
}
