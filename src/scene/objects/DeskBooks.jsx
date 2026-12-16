import React from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { canvasMap } from './sideboardFinish'

// Millimetres. One shared atlas and finish let the desk's Merge batch both
// books, including the page edges, woven closures and foil blocking.
const size = 1024
const blue = [8, 8, 544, 744]
const ochre = [568, 8, 448, 368]
const paper = [568, 400, 448, 160]
const binding = [568, 584, 448, 144]
const elastic = [568, 752, 88, 264]
const ribbon = [680, 752, 88, 264]
const plain = [8, 776, 544, 240]

function stamp(g) {
  g.strokeStyle = g.fillStyle = '#efd49b'
  g.lineWidth = 3
  g.lineJoin = 'round'
  g.textAlign = 'center'
  g.font = 'bold 55px Georgia, serif'
  g.fillText('R E C I F E', 274, 426)
  g.font = 'bold 14px Arial, sans-serif'
  g.fillText('C A D E R N O   D E   V I A G E M', 274, 465)
  g.beginPath()
  for (const [i, h] of [64, 88, 72, 104, 58].entries()) {
    const x = 143 + i * 52
    const y = 353 - h
    g.rect(x, y, 52, h)
    g.moveTo(x - 2, y + 6)
    g.lineTo(x + 54, y + 6)
    if (i % 2 === 0) {
      g.moveTo(x + 4, y)
      g.quadraticCurveTo(x + 26, y - 27, x + 48, y)
    }
    for (const offset of [8, 23, 38]) {
      g.moveTo(x + offset - 3, 353)
      g.lineTo(x + offset - 3, 333)
      g.arc(x + offset + 2, 333, 5, Math.PI, 2 * Math.PI)
      g.lineTo(x + offset + 7, 353)
      g.rect(x + offset - 2, y + 15, 8, 14)
    }
  }
  g.moveTo(128, 354)
  g.lineTo(420, 354)
  g.stroke()
  g.beginPath()
  g.arc(269, 221, 16, 0, 2 * Math.PI)
  g.fill()
}

const atlas = canvasMap(size, size, g => {
  let seed = 83
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  function swatch([x, y, w, h], color, paint) {
    g.save()
    g.translate(x, y)
    g.fillStyle = color
    g.fillRect(-8, -8, w + 16, h + 16)
    paint?.(w, h)
    g.restore()
  }
  swatch(blue, '#448db2', (w, h) => {
    g.fillStyle = '#265c77'
    g.fillRect(-8, -8, 57, h + 16)
    g.fillStyle = '#204e67'
    g.fillRect(49, -8, 6, h + 16)
    g.fillStyle = '#71abc0'
    g.fillRect(55, -8, 3, h + 16)
    g.strokeStyle = '#88b0bb'
    g.lineWidth = 1.8
    g.setLineDash([6, 5])
    g.strokeRect(68, 14, w - 82, h - 28)
    g.setLineDash([])
    stamp(g)
    // Soft contact on either side of the elastic, baked into the cloth.
    const shade = g.createLinearGradient(456, 0, 502, 0)
    shade.addColorStop(0, '#0a1a2500')
    shade.addColorStop(0.24, '#0a1a2588')
    shade.addColorStop(0.81, '#0a1a2588')
    shade.addColorStop(1, '#0a1a2500')
    g.fillStyle = shade
    g.fillRect(456, 0, 46, h)
  })
  swatch(plain, '#38799a')
  swatch(ochre, '#eab143')
  swatch(binding, '#d69532', (w, h) => {
    for (const x of [31, 39, w - 39, w - 31]) {
      g.fillStyle = '#8c4f1b'
      g.fillRect(x, -8, 4, h + 16)
      g.fillStyle = '#ffdb80'
      g.fillRect(x + 4, -8, 2, h + 16)
    }
    g.fillStyle = '#794118'
    g.textAlign = 'center'
    g.font = 'bold 54px Georgia, serif'
    g.fillText('A T L A S', w / 2, 92, 182)
  })
  swatch(paper, '#f3e6ca', (w, h) => {
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = 'rgba(102,69,37,' + (y % 20 === 0 ? 0.4 : random() * 0.23) + ')'
      g.fillRect(-8, y, w + 16, 1 + random())
    }
    const edge = g.createLinearGradient(0, 0, 0, h)
    edge.addColorStop(0, '#54361588')
    edge.addColorStop(0.2, '#54361500')
    edge.addColorStop(0.8, '#54361500')
    edge.addColorStop(1, '#54361577')
    g.fillStyle = edge
    g.fillRect(-8, -8, w + 16, h + 16)
  })
  swatch(elastic, '#15394d', (w, h) => {
    for (let x = 4; x < w; x += 6) {
      g.fillStyle = '#335665'
      g.fillRect(x, -8, 2, h + 16)
    }
  })
  swatch(ribbon, '#cc5031')
  const pixels = g.getImageData(0, 0, size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = (random() - 0.5) * 19 + (x % 3 ? 2 : -4) + (y % 3 ? 3 : -6)
      const k = 4 * (x + y * size)
      for (let c = 0; c < 3; c++) pixels.data[k + c] += grain
    }
  }
  g.putImageData(pixels, 0, 0)
})
const finish = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.78 })

// Rounded boards overhang the recessed paper block. Project the atlas
// across the cover, the spine or the cut page edges as appropriate.
function part(dimensions, position, swatch, radius) {
  const [w, h, d] = dimensions
  const geometry = new RoundedBoxGeometry(w, h, d, 1, radius)
  const { position: p, uv } = geometry.attributes
  const [left, top, width, height] = swatch
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w, y = p.getY(i) / h, z = p.getZ(i) / d
    const u = swatch === binding ? z : x
    const v = swatch === paper || swatch === binding ? -y : z
    uv.setXY(i, (left + (u + 0.5) * width) / size, 1 - (top + (v + 0.5) * height) / size)
  }
  return geometry.translate(...position)
}

function book(w, d, cover, back, spine) {
  return [
    part([w, 3.2, d], [0, 1.6, 0], back, 1.5),
    part([w - 12, 28.6, d - 8], [2, 17.5, 0], paper, 1.6),
    part([w, 3.2, d], [0, 33.4, 0], cover, 1.5),
    part([12, 34.8, d - 1], [5 - w / 2, 17.5, 0], spine, 5.5),
  ]
}
const lower = book(320, 240, ochre, ochre, binding)
const upper = book(220, 300, blue, plain, plain)
upper.push(part([11, 1.5, 301], [84, 35.7, 0], elastic, 0.72))
for (const side of [-1, 1]) {
  upper.push(part([11, 35.8, 1.6], [84, 18, side * 150.5], elastic, 0.75))
}
// Bend the ribbon down over the edge of the cover, curling its free end.
const bookmark = part([12, 0.8, 27], [0, 0, 0], ribbon, 0.36)
const points = bookmark.attributes.position
for (let i = 0; i < points.count; i++) {
  const t = points.getZ(i) / 27 + 0.5
  points.setXYZ(i, -44 + points.getX(i) + 3 * t * t,
    14 + points.getY(i) - 12 * t + 1.6 * Math.sin(t * Math.PI * 2), 143 + 23 * t)
}
bookmark.computeVertexNormals()
upper.push(bookmark)

export function DeskBooks() {
  return (
    <group position={[0.85, 0, 0.25]} scale={0.001}>
      {lower.map(piece => <mesh key={piece.uuid} geometry={piece} material={finish} castShadow receiveShadow />)}
      <group position={[0, 35, 0]} rotation-y={0.1 - Math.PI / 2}>
        {upper.map(piece => <mesh key={piece.uuid} geometry={piece} material={finish} castShadow receiveShadow />)}
      </group>
    </group>
  )
}
