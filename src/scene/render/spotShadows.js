import * as THREE from 'three'
import { office } from './shading'

// Every spot light draws its shadow into one tile of a shared map. Three still
// renders each light on its own schedule; only the viewport, the clear area
// and the final matrix are redirected.
const COLS = 3
const ROWS = 2
let atlas
let users = 0

function sharedMap(tile) {
  if (atlas && atlas.width !== COLS * tile) {
    atlas.dispose()
    atlas = null
  }
  if (!atlas) {
    atlas = new THREE.WebGLRenderTarget(COLS * tile, ROWS * tile, {
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    })
    atlas.texture.name = 'SpotShadowAtlas'
    atlas.scissorTest = true
    office.oSpotAtlas.value = atlas.texture
  }
  return atlas
}

// Gives `light` the tile `index` (0 to 5). Returns a cleanup function.
export function atlasTile(light, index, tile) {
  const shadow = light.shadow
  const col = index % COLS
  const row = Math.floor(index / COLS)
  const place = new THREE.Matrix4().set(
    1 / COLS, 0, 0, col / COLS,
    0, 1 / ROWS, 0, row / ROWS,
    0, 0, 1, 0,
    0, 0, 0, 1,
  )
  shadow.mapSize.set(tile, tile)
  shadow.map = sharedMap(tile)
  shadow._viewports[0].set(col, row, 1, 1)
  // called for each light right before Three binds and clears its map
  shadow.getFrameExtents = () => {
    shadow.map = sharedMap(tile)
    shadow.map.scissor.set(col * tile, row * tile, tile, tile)
    return shadow._frameExtents
  }
  const update = Object.getPrototypeOf(shadow).updateMatrices
  shadow.updateMatrices = function (owner) {
    update.call(this, owner)
    this.matrix.premultiply(place)
  }
  shadow.dispose = () => {} // the map belongs to all of them
  shadow.needsUpdate = true
  users++
  return () => {
    shadow.map = null
    if (--users === 0) {
      atlas?.dispose()
      atlas = null
    }
  }
}
