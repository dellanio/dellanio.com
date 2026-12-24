import * as THREE from 'three'
import sheet from '../render/maps/prints.json'

// Everything printed on the small things of both rooms: bottle labels, crate
// logos, the cooler's header, magazine covers. One sheet, drawn by
// render/bake/prints.py, so that they can all share a material.
const url = new URL('../render/maps/prints.webp', import.meta.url).href
let map
export function printsMap() {
  if (!map) {
    map = new THREE.TextureLoader().load(url)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
  }
  return map
}

const shared = {}
const once = (key, make) => (shared[key] ??= make())
// Cut paper: labels and covers.
export const paper = () => once('paper', () => new THREE.MeshStandardMaterial({ map: printsMap(), roughness: 0.62, alphaTest: 0.5 }))
// Ink straight on the plastic, letting its relief and dirt through.
export const ink = () => once('ink', () => new THREE.MeshStandardMaterial({ map: printsMap(), roughness: 0.5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))

// Moves a geometry's 0..1 UVs onto one print, or onto a part of it (x, y, w, h from its lower left corner).
export function onPrint(geometry, name, part = [0, 0, 1, 1]) {
  const [x, y, w, h] = sheet[name]
  const { uv } = geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x + (part[0] + uv.getX(i) * part[2]) * w, y + (part[1] + uv.getY(i) * part[3]) * h)
  return geometry
}

export const flatPrint = (name, w, h) => onPrint(new THREE.PlaneGeometry(w, h), name)

// A label wrapped round a bottle, facing +z: from height y0 (radius r0) to y1 (radius r1).
export function wrappedPrint(name, part, y0, y1, r0, r1, width) {
  const arc = width / ((r0 + r1) / 2)
  const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, Math.max(4, Math.ceil(arc * 4)), 1, true, -arc / 2, arc)
  return onPrint(g.translate(0, (y0 + y1) / 2, 0), name, part)
}
