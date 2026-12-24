import * as THREE from 'three'
import { office, PLANES } from './shading'

// Loads each room's path-traced light (written by bake/bake.js) and puts the
// one on screen into the shared uniforms. Until it arrives, or if it fails, the
// room keeps its plain hemisphere fill.
export const bounced = { ready: false, room: null, sets: {} }

const FILES = {
  day: {
    volume: new URL('./gi/office.bin', import.meta.url).href,
    planes: new URL('./gi/office.webp', import.meta.url).href,
    layout: new URL('./gi/office.json', import.meta.url).href,
  },
  night: {
    volume: new URL('./gi/boteco.bin', import.meta.url).href,
    planes: new URL('./gi/boteco.webp', import.meta.url).href,
    layout: new URL('./gi/boteco.json', import.meta.url).href,
  },
}

function unpack(bytes, { grid: { res: [nx, ny, nz] }, top }) {
  const half = THREE.DataUtils.toHalfFloat
  const out = new Uint16Array(bytes.length)
  for (let i = 0; i < bytes.length; i += 4) {
    const mean = (bytes[i] / 255) ** 2 * top
    out[i] = half(mean)
    for (let j = 1; j < 4; j++) out[i + j] = half(((bytes[i + j] - 127.5) / 127) * 2 * mean)
  }
  const t = new THREE.Data3DTexture(out, nx, ny, nz * 3)
  t.format = THREE.RGBAFormat
  t.type = THREE.HalfFloatType
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

async function load(room) {
  const files = FILES[room]
  const [layout, bytes, map] = await Promise.all([
    fetch(files.layout).then((r) => r.json()),
    fetch(files.volume).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)),
    new THREE.TextureLoader().loadAsync(files.planes),
  ])
  const { grid, range, size, planes } = layout
  map.colorSpace = THREE.SRGBColorSpace
  map.generateMipmaps = false
  map.minFilter = map.magFilter = THREE.LinearFilter
  const matrices = Array.from({ length: PLANES }, () => new THREE.Matrix4())
  const rects = Array.from({ length: PLANES }, () => new THREE.Vector4(2, 2, -2, -2))
  planes.slice(0, PLANES).forEach(({ at, u, v, n, rect: [x, y, w, h] }, i) => {
    const U = new THREE.Vector3(...u), V = new THREE.Vector3(...v), N = new THREE.Vector3(...n), O = new THREE.Vector3(...at)
    const lu = U.length(), lv = V.length()
    // world position to atlas coordinates; z is the height above the plane.
    // One texel of border keeps neighbouring maps from bleeding in.
    const su = (w - 2) / size / lu, sv = (h - 2) / size / lv
    U.divideScalar(lu); V.divideScalar(lv)
    matrices[i].set(
      U.x * su, U.y * su, U.z * su, (x + 1) / size - U.dot(O) * su,
      V.x * sv, V.y * sv, V.z * sv, (y + 1) / size - V.dot(O) * sv,
      N.x, N.y, N.z, -N.dot(O),
      0, 0, 0, 1,
    )
    rects[i].set((x + 0.5) / size, (y + 0.5) / size, (x + w - 0.5) / size, (y + h - 0.5) / size)
  })
  const min = new THREE.Vector3(...grid.min)
  bounced.sets[room] = {
    oVolume: unpack(bytes, layout), oVolumeRes: new THREE.Vector3(...grid.res), oVolumeMin: min,
    oVolumeSize: new THREE.Vector3(...grid.max).sub(min),
    oPlaneMap: map, oPlaneRange: range, oPlaneMatrix: matrices, oPlaneRect: rects,
  }
}

const loading = {}
export const loadIrradiance = (room) => (loading[room] ??= load(room).catch((error) => console.warn('Room light not loaded, using the plain fill', error)))

export function showIrradiance(room) {
  const set = bounced.sets[room]
  if (set && bounced.room !== room) {
    for (const name in set) office[name].value = set[name]
    bounced.room = room
  }
  bounced.ready = !!set
}
