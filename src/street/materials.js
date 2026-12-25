import * as THREE from 'three'
import PAINTS from './paints.json'
import WINDOWS from './windows.json'

// What each part of the models is made of. The colours come from the palette
// (paints.json, written by bake/ground.py); the surface from maps/.
//
// tile   size in metres of one repeat, and where it starts
// base   the colour the surface was drawn in: it is divided out, so that the
//        paint decides. Stucco and wood were drawn in a grey of 0.8.
const GREY = '#cccccc'
const STUCCO = { map: 'stucco', tile: [2.4, 2.4, 0, 0], base: GREY, depth: 0.22, roughness: 1, wear: true, even: 0.6 }
const TRIM = { ...STUCCO, tile: [1.7, 1.7, 0.4, 0.7], depth: 0.12, age: 0.42, even: 0.4 }
const WOOD = { map: 'wood', tile: [0.8, 0.8, 0, 0], base: GREY, depth: 0.45, roughness: 1, turned: true, wear: true, age: 0.15 }
const STONE = { map: 'concrete', tile: [2, 2, 0, 0], base: '#9A9083', depth: 1, roughness: 1 }
const plain = (roughness, more) => ({ roughness, ...more })
// A building seen from afar (shading.js, STREET_TOWER): the piece its wall repeats, in metres, the windows in that piece,
// and how they are: see there. `at` is where the first piece starts, `top` the height of the roof, if known.
const tower = (cell, holes, { at = [0, 0], deep = [0.22, 0.3, 0.8], sash = [0.7, 0.35, 0.3, 0.6], top = 200, ...more } = {}) => plain(0.88, { tower: { cell: [...cell, ...at], holes, deep, sash, top }, ...more })

const PARTS = {
  wall: { ...STUCCO, wall: true, age: 0.62 },
  wall_side: { ...STUCCO, varied: 2 }, hall: { ...STUCCO, wear: false },
  trim: TRIM, salmon: { ...TRIM, wall: true, age: 1 }, crest: { ...TRIM, tile: [0.9, 0.9, 0, 0] },
  crest_blue: { ...TRIM, tile: [0.9, 0.9, 0, 0] }, crest_red: { ...TRIM, tile: [0.9, 0.9, 0, 0] }, crest_green: { ...TRIM, tile: [0.9, 0.9, 0, 0] },
  wood: WOOD, shutter: WOOD, balustrade: { ...WOOD, tile: [0.5, 0.5, 0, 0], wear: false }, scroll: { ...WOOD, wear: false },
  curtain: plain(0.16, { glass: true }), curtain_pale: plain(0.16, { glass: true }), glass: plain(0.05, { glass: true, env: 2 }), dark: plain(0.9),
  iron: plain(0.55), rail: plain(0.6), post: plain(0.45), box: plain(0.5), wire: plain(0.7, { wire: true }), insulator: plain(0.25), globe: plain(0.22), drain: plain(0.95),
  tile: { map: 'tile', tile: [2.28, 2.28, 0, 0], base: '#A06a4c', depth: 0.9, roughness: 1, varied: 1 },
  azulejo: { map: 'azulejo', tile: [1.072, 1.072, -26.7, 0], base: '#BEC2CB', depth: 1, roughness: 1, wear: true, age: 0.5 },
  losango: { map: 'losango', tile: [0.758, 0.758, -39.15, 0], base: '#B9B6B9', depth: 1, roughness: 1, wear: true, age: 0.6 },
  mortar: STONE, cement: { ...STONE, varied: 2 }, stone: STONE, block: { ...STONE, tile: [1.1, 1.1, 0.3, 0], depth: 0.6 }, pole: { ...STONE, tile: [1.3, 1.3, 0, 0] }, coping: { ...STONE, varied: 1, base: '#8d8376' },
  pebble: { ...STONE, tile: [0.7, 0.7, 0, 0], roughness: 0.7 },
  walk: { ...STONE, depth: 0.45, varied: 2, slab: true }, road: { map: 'asphalt', tile: [1.8, 1.8, 0, 0], base: '#5A5957', depth: 0.4, roughness: 1, varied: 2, road: true },
  earth: { map: 'earth', tile: [4, 4, 0, 0], base: '#947C65', depth: 0.7, roughness: 1, varied: 2 },
  bank: { map: 'bank', tile: [8, 2.05, 0, 2], base: '#7D7062', depth: 1, roughness: 1, varied: 1 },
  bridge: { ...STONE, varied: 2 },
  side: { ...TRIM, wear: false }, ochre: TRIM, cream: { ...TRIM, wear: false }, dome: plain(0.5), rust: plain(0.75), lawn: { map: 'earth', tile: [1.6, 1.6, 0, 0], base: '#947C65', depth: 0.8, roughness: 1 },
  plaza: { ...STONE, tile: [1.5, 1.5, 0, 0], depth: 0.5, varied: 2 }, leg: plain(0.6), plank: { ...WOOD, wear: false },
  tower0: tower([3.2, 3.0], [[0.61, 2.59, 1.02, 2.34]]), tower1: tower([4.4, 2.95], [[0.62, 3.78, 1.0, 2.48]], { sash: [0.8, 0.45, 0.25, 0.7] }),
  tower2: tower([2.6, 3.05], [[0.65, 1.95, 1.04, 2.32]], { sash: [0.65, 0.3, 0.3, 0.5] }), tower3: tower([3.6, 3.1], [[0.22, 3.38, 1.05, 2.3]], { deep: [0.3, 0.45, 0.8] }), far_bank: plain(0.95),
}
const HOUSES = { casa5: [-20.3, 0, 20.3, 14.5], casa6: [0, 0, 17.5, 14.5], casa7: [17.5, 0, 9.2, 14.5],
  casa8: [26.7, 0, 7.6, 14.5], casa9: [34.3, 0, 9.7, 14.5], casa10: [44.0, 0, 8.1, 15.5], casa11: [52.1, 0, 7.7, 15.5],
  casa12: [59.8, 0, 25.3, 18.5], casa4: [-33.4, 0, 13.1, 15.5], casa3: [-41.6, 0, 8.2, 20.5], casa2: [-49.3, 0, 7.7, 14.5],
  casa1: [-57.5, 0, 8.2, 14.5], ginasio: [262, 0, 68.3, 14.5], palacio: [203.1, 0, 35.4, 28] } // what each wear map covers
const SHADOWLESS = /^(tower|far_bank|glass|curtain|dark|hall|walk|road|earth|bank|drain|pebble|lawn|plaza)/

function make(model, name, assets) {
  const cut = WINDOWS[model]?.[name] // written by bake/fundo.py
  const part = cut ? tower(cut.cell, cut.holes, cut) : PARTS[name] ?? PARTS[name.replace(/\d+$/, '')]
  if (!part) throw new Error(`no material for "${name}" in ${model}`)
  const m = new THREE.MeshStandardMaterial({ name: `${model}.${name}`, roughness: part.roughness, metalness: 0 })
  m.color.set(PAINTS[model][name] ?? '#808080')
  m.envMapIntensity = part.env ?? 1
  m.defines = { STANDARD: '', STREET: '' }
  if (part.map) {
    const base = new THREE.Color(part.base)
    m.color.setRGB(m.color.r / base.r, m.color.g / base.g, m.color.b / base.b)
    const [map, relief] = assets.pairs[part.map]
    m.defines.STREET_MAP = ''
    m.userData.uniforms = { sMap: { value: map }, sRelief: { value: relief }, sTile: { value: new THREE.Vector4(...part.tile) }, sDepth: { value: model.startsWith('casa') || !HOUSES[model] ? part.depth : part.depth * 0.15 } } // the school and the palace are seen from further off
    if (part.turned) m.defines.STREET_TURNED = ''
  }
  if (part.even) m.defines.STREET_EVEN = part.even.toFixed(2)
  if (part.varied) m.defines.STREET_VARIED = part.varied
  if (part.wear && HOUSES[model] && !(name === 'wall_side' && !model.startsWith('casa'))) { // the ends of the school and the palace are in view: a front's stains would smear on them
    m.defines.STREET_WEAR = ''
    if (part.wall) m.defines.STREET_WALL = ''
    Object.assign(m.userData.uniforms, { sWear: { value: assets[`${model}_wear`] }, sHouse: { value: new THREE.Vector4(...HOUSES[model]) }, sAge: { value: part.age ?? 1 } })
  }
  if (part.glass) m.defines.STREET_GLASS = ''
  if (part.wire) m.defines.STREET_WIRE = ''
  if (part.slab) m.defines.STREET_SLAB = ''
  if (part.road) m.defines.STREET_ROAD = ''
  if (part.tower) {
    const { cell, holes, deep, sash, top } = part.tower
    m.defines.STREET_TOWER = ''
    m.userData.uniforms = { sCell: { value: new THREE.Vector4(...cell) }, sMany: { value: holes.length }, sDeep: { value: new THREE.Vector4(...deep, top) }, sSash: { value: new THREE.Vector4(...sash) },
      sHoles: { value: Array.from({ length: 6 }, (_, i) => new THREE.Vector4(...(holes[i] ?? [0, 0, 0, 0]))) } }
  }
  if (part.map || part.glass || part.tower) m.defines.STREET_SURFACE = ''
  return m
}

// Gives a loaded model its materials and the light stored with it.
export function dress(scene, model, assets) {
  scene.updateMatrixWorld(true)
  scene.traverse((o) => {
    if (!o.isMesh) return
    const { geometry } = o, name = o.material.name.replace(/\.\d+$/, '')
    geometry.setAttribute('light', geometry.attributes.color)
    geometry.deleteAttribute('color')
    o.material.dispose()
    o.material = make(model, name, assets)
    o.castShadow = !SHADOWLESS.test(name)
    o.receiveShadow = !/^(tower|far_bank)/.test(name)
    o.matrixAutoUpdate = false
  })
  return scene
}
