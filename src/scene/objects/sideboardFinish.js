import * as THREE from 'three'

export function canvasMap(width, height, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'))
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// A small reflection map for the polished parts. The broad window and thin
// overhead strip stay local to the sideboard, without another light in the room.
export const reflections = canvasMap(512, 256, (g) => {
  const light = g.createLinearGradient(0, 0, 0, 256)
  light.addColorStop(0, '#d5d8df')
  light.addColorStop(0.48, '#565961')
  light.addColorStop(0.58, '#26232a')
  light.addColorStop(1, '#9a8878')
  g.fillStyle = light
  g.fillRect(0, 0, 512, 256)
  g.fillStyle = '#fffbed'
  g.fillRect(220, 51, 70, 48)
  g.fillRect(310, 50, 14, 61)
  g.fillRect(25, 69, 122, 8)
  g.fillRect(424, 66, 40, 52)
  g.fillStyle = '#4a4641'
  g.fillRect(252, 51, 3, 48)
})
reflections.mapping = THREE.EquirectangularReflectionMapping
