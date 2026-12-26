import * as THREE from 'three'
import { compileRoom } from '../scene/compileRoom'
import { openStreet } from './assets'
import { fetchAll } from './files'
import { northFiles } from './list'
import { dress } from './materials'
import { northPlants } from './plants'
import { done } from './prepare'

// The Ginásio Pernambucano, the palace beside it and their square. They come
// after the street has opened, and piece by piece, so that nothing stops.
export async function bringNorth({ gl, scene, camera, tier, world }) {
  const files = await fetchAll(northFiles(tier === 'low'), { atOnce: 3 })
  const { scenes, ...wears } = await openStreet(files)
  for (const t of Object.values(wears)) {
    gl.initTexture(t)
    t.image.close?.()
    await done(gl)
  }
  const group = new THREE.Group(), assets = { ...world.assets, ...wears }
  for (const [name, one] of Object.entries(scenes)) group.add(dress(one, name, assets))
  if (tier === 'low') group.traverse((o) => { if (o.material?.defines?.STREET_WIRE === '') o.material.transparent = true }) // see shading.js
  for (const piece of northPlants(tier, world.trees)) {
    group.add(piece)
    await done(gl)
  }
  await compileRoom({ gl, scene, camera }, group, 4)
  const pieces = []
  group.traverse((o) => { if (o.isMesh) pieces.push(o) })
  for (const o of pieces) o.visible = false
  world.root.add(group)
  while (pieces.length) {
    for (const o of pieces.splice(0, 6)) o.visible = true
    await done(gl)
  }
}
