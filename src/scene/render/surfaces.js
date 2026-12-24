import * as THREE from 'three'

// Colour and relief of both rooms' large surfaces, drawn by bake/surfaces.py.
// A relief map holds the slope in red and green and the roughness in blue, so
// one texture feeds both: the OFFICE_RELIEF define tells the shader (shading.js).
const FILES = {
  floor: [new URL('./maps/floor.webp', import.meta.url).href, new URL('./maps/floor_relief.jpg', import.meta.url).href],
  tiles: [new URL('./maps/tiles.webp', import.meta.url).href, new URL('./maps/tiles_relief.jpg', import.meta.url).href],
  plaster: [new URL('./maps/plaster.webp', import.meta.url).href, new URL('./maps/plaster_relief.jpg', import.meta.url).href],
  botecoTiles: [new URL('./maps/boteco_tiles.webp', import.meta.url).href, new URL('./maps/boteco_tiles_relief.jpg', import.meta.url).href],
  botecoPlaster: [new URL('./maps/boteco_plaster.webp', import.meta.url).href, new URL('./maps/boteco_plaster_relief.jpg', import.meta.url).href],
  desk: [new URL('./maps/desk.webp', import.meta.url).href, new URL('./maps/desk_relief.jpg', import.meta.url).href],
  sign: [new URL('./maps/sign.webp', import.meta.url).href, new URL('./maps/sign_relief.jpg', import.meta.url).href],
  pothos: [new URL('./maps/pothos.webp', import.meta.url).href, new URL('./maps/pothos_relief.jpg', import.meta.url).href],
  wood: [new URL('./maps/wood.webp', import.meta.url).href, new URL('./maps/wood_relief.jpg', import.meta.url).href],
}

// Each picture is fetched and sent to the GPU once, however many ways it is
// laid out. The request waits for the current render to end: it reports to
// useProgress, which must not change while React is rendering.
const loader = new THREE.ImageLoader()
const pictures = new Map()
function picture(url) {
  if (!pictures.has(url)) {
    const entry = { source: new THREE.Source(null), uses: [] }
    pictures.set(url, entry)
    queueMicrotask(() => loader.load(url, (image) => {
      entry.source.data = image
      for (const texture of entry.uses) texture.needsUpdate = true
    }))
  }
  const { source, uses } = pictures.get(url)
  const texture = new THREE.Texture()
  texture.source = source
  if (source.data) texture.needsUpdate = true
  uses.push(texture)
  return texture
}

const sets = new Map()

// `repeat` is per unit of UV; `channel` 1 reads the UVs laid out in metres;
// `turned` runs the pattern up instead of across.
export function surfaceMaps(name, repeat = [1, 1], { channel = 0, turned = false, offset = [0, 0] } = {}) {
  const key = `${name}|${repeat}|${channel}|${turned}|${offset}`
  if (!sets.has(key)) {
    const [map, relief] = FILES[name].map((url, i) => {
      const t = picture(url)
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(...repeat)
      t.offset.set(...offset)
      t.channel = channel
      if (turned) t.rotation = Math.PI / 2
      t.anisotropy = 8
      if (i === 0) t.colorSpace = THREE.SRGBColorSpace
      return t
    })
    sets.set(key, { map, relief })
  }
  return sets.get(key)
}

// Gives a material one of its finishes, clearing the one before.
const FINISH = ['map', 'normalMap', 'roughnessMap', 'bumpMap', 'color', 'roughness', 'metalness', 'envMap']
export function finish(material, props, defines = {}) {
  const next = { normalMap: null, roughnessMap: null, bumpMap: null, ...props }
  for (const key of FINISH) if (key in next) key === 'color' ? material.color.copy(next.color) : (material[key] = next[key])
  if (next.normalScale) material.normalScale.setScalar(next.normalScale)
  for (const name of ['OFFICE_RELIEF', 'OFFICE_TILED']) delete material.defines[name]
  Object.assign(material.defines, defines)
  material.needsUpdate = true
}

// UVs in metres for a box: along the longer side of each face runs the grain.
// `shift` moves the pattern so that two boards never show the same piece of it.
export function metricBox(size, { grain = false, shift = [0, 0], channel = 'uv' } = {}) {
  const geometry = new THREE.BoxGeometry(...size)
  const { position, normal } = geometry.attributes
  const uv = new Float32Array(position.count * 2)
  const p = [0, 0, 0], n = [0, 0, 0]
  const longest = size.indexOf(Math.max(...size))
  for (let i = 0; i < position.count; i++) {
    p[0] = position.getX(i); p[1] = position.getY(i); p[2] = position.getZ(i)
    n[0] = Math.abs(normal.getX(i)); n[1] = Math.abs(normal.getY(i)); n[2] = Math.abs(normal.getZ(i))
    const face = n.indexOf(1)
    let [a, b] = [0, 1, 2].filter((k) => k !== face)
    if (face === 0) [a, b] = [2, 1]
    if (grain && b === longest) [a, b] = [b, a]
    uv[i * 2] = p[a] + shift[0]
    uv[i * 2 + 1] = p[b] + shift[1]
  }
  geometry.setAttribute(channel, new THREE.BufferAttribute(uv, 2))
  return geometry
}
