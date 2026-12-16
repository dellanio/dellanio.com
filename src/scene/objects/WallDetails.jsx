import React from 'react'
import { Box, Cyl, Morph, Panel } from '../primitives'
import { ROOM, WINDOW } from '../Room'
import { canvasMap } from './sideboardFinish'

const paper = '#f7edd8'
const ink = '#253036'
const prints = [canvasMap(320, 416, g => {
  g.fillStyle = paper
  g.fillRect(0, 0, 320, 416)
  g.fillStyle = '#80b6b3'
  g.fillRect(32, 38, 256, 326)
  g.fillStyle = '#f9d697'
  g.beginPath()
  g.arc(171, 112, 35, 0, 2 * Math.PI)
  g.fill()
  const rect = (x, y, w, h, c) => {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  ;['#cc5940', '#387774', '#efa635'].forEach((color, i) => {
    const x = 32 + 85 * i
    const top = [147, 207, 87][i]
    rect(x, top, 86, 327 - top, color)
    if (!i) {
      g.beginPath()
      g.moveTo(x, top)
      g.lineTo(x + 42, 119)
      g.lineTo(x + 85, top)
      g.fill()
    }
    for (let y = top; y < 327; y += 60) {
      rect(x, y, 86, 5, paper)
      for (let j = 0; j < 3; j++) {
        const left = x + 6 + j * 26
        g.fillStyle = ink
        g.strokeStyle = paper
        g.lineWidth = 3
        g.beginPath()
        g.roundRect(left, y + 13, 20, 46, [10, 10, 0, 0])
        g.fill()
        g.stroke()
        if (y < 267) rect(left - 2, y + 42, 24, 3, paper)
      }
    }
  })
  rect(32, 328, 256, 8, paper)
  rect(32, 336, 256, 28, '#967769')
  g.fillStyle = ink
  g.font = 'bold 13px monospace'
  g.fillText('R E C I F E    •    P E', 66, 390)
}), canvasMap(320, 416, g => {
  g.fillStyle = paper
  g.fillRect(0, 0, 320, 416)
  g.fillStyle = '#ebdabc'
  g.fillRect(23, 22, 274, 372)
  g.strokeStyle = ink
  g.lineWidth = 4
  g.lineJoin = 'round'
  function poly(color, ...points) {
    g.fillStyle = color
    g.beginPath()
    for (const [x, y] of points) g.lineTo(x, y)
    g.closePath()
    g.fill()
    g.stroke()
  }
  g.translate(155, 172)
  const p = (x, y, z) => [x - z, (x + z) * 0.48 - y]
  function block(x, y, z, w, h, d, face, side) {
    const a = p(x, y, z), b = p(x + w, y, z), c = p(x + w, y, z + d), e = p(x, y, z + d)
    poly('#fef0cd', a, b, c, e)
    poly(side, b, p(x + w, y - h, z), p(x + w, y - h, z + d), c)
    poly(face, e, c, p(x + w, y - h, z + d), p(x, y - h, z + d))
  }
  block(-38, 2, -60, 124, 28, 106, '#d68364', '#39485e')
  block(-30, 106, -49, 105, 104, 88, '#ecc998', '#bb5751')
  poly('#315770', p(-20, 94, 40), p(64, 94, 40), p(64, 30, 40), p(-20, 30, 40))
  poly('#8bd3c3', p(-14, 84, 40), p(15, 84, 40), p(-14, 58, 40))
  block(-47, -21, 64, 129, 10, 37, '#f2c996', '#b8473b')
  g.lineWidth = 2
  for (let j = 0; j < 3; j++) for (let k = 0; k < 11; k++) {
    const x = -41 + k * 11, z = 67 + j * 11
    poly(ink, p(x,-21,z), p(x+8,-21,z), p(x+8,-21,z+7), p(x,-21,z+7))
  }
  block(107, -20, 58, 16, 8, 25, '#d68364', ink)
})]

function Plate({ socket = false, ...props }) {
  return (
    <group {...props}>
      <Box size={[0.092, 0.142, 0.014]} radius={0.006} color={paper} />
      <Box size={[0.048, 0.064, 0.004]} position={[0, 0, 0.008]} color="#978366" />
      <Box size={[0.044, 0.06, 0.008]} rotation-x={socket ? 0 : -0.13} position={[0, 0, 0.012]} color={paper} />
      {(socket ? [[0, 0.01], [-0.012, -0.004], [0.012, -0.004]] : [[0, 0.054], [0, -0.054]]).map(([x,y]) => (
        <Cyl key={x + ':' + y} r={socket ? 0.004 : 0.002} seg={8} h={0.002} color={ink}
          position={[x, y, socket ? 0.016 : 0.007]} rotation-x={Math.PI / 2} />
      ))}
    </group>
  )
}

export function WallDetails() {
  return (
    <>
      <Morph phase="day" delay={0.05} position={[-2, 1.9, -ROOM.half]}>
        {prints.map((map, i) => {
          const w = i ? 0.426 : 0.546
          return (
            <group key={i} position={i ? [0.36, -0.026, 0.02] : [-0.2, 0.168, 0.02]}>
              <Box size={[w, w * 1.3, 0.04]} radius={0.006} color="#211f1d" />
              <Panel size={[w - 0.046, w * 1.3 - 0.046]} position-z={0.021} map={map} receiveShadow />
            </group>
          )
        })}
      </Morph>
      <Morph phase="day" delay={0.02} position={[WINDOW.x1 + 0.73, 1.58, -ROOM.half]}>
        <Plate position={[0, 0, 0.007]} />
        <Plate socket position={[0.28, -1.21, 0.013]} />
      </Morph>
    </>
  )
}
