import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Box, Cyl, Hotspot, Morph, PhaseLight } from '../primitives'
import { LAYOUT } from '../layout'
import { timeState } from '../state'
import { woodTexture } from '../textures'
import { canvasMap } from './sideboardFinish'

const trim = { metalness: 0.46, roughness: 0.41, emissive: '#806440', emissiveIntensity: 0.37 }
const brass = '#e1c499'
const black = '#221f1b'
const front = [Math.PI / 2, 0, 0]

// A softly squared face with a slight crown. Texture coordinates stay on
// the original grid, bending the raster along the edges of the glass.
function tubeFace() {
  const geometry = new THREE.PlaneGeometry(2, 2, 36, 28)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i)
    p.setXYZ(i, 0.329 * u * (1 - 0.08 * v ** 6), 0.246 * v * (1 - 0.1 * u ** 6),
      0.044 * (1 - 0.58 * u * u - 0.42 * v * v))
  }
  geometry.computeVertexNormals()
  return geometry
}
const glass = tubeFace()

// Paint the static broadcast once. Only the players, ball and timer move.
const field = canvasMap(384, 288, g => {
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? '#36894d' : '#3c9854'
    g.fillRect(i * 32, 0, 32, 288)
  }
  g.strokeStyle = 'rgba(199,232,189,0.72)'
  g.lineWidth = 2
  g.strokeRect(16, 35, 352, 228)
  g.beginPath()
  g.moveTo(192, 35)
  g.lineTo(192, 263)
  g.stroke()
  g.beginPath()
  g.arc(192, 149, 35, 0, 2 * Math.PI)
  g.stroke()
  for (const x of [16, 368]) {
    const side = x < 192 ? 1 : -1
    g.strokeRect(x, 89, side * 55, 120)
    g.strokeRect(x, 120, side * 20, 58)
    g.strokeRect(x, 132, -side * 10, 34)
  }
  g.fillStyle = '#0e2231'
  g.fillRect(35, 10, 198, 24)
  g.fillStyle = '#ffc653'
  g.fillRect(86, 10, 50, 24)
  g.font = 'bold 17px monospace'
  g.fillStyle = '#fff'
  g.fillText('SPT', 44, 28)
  g.fillText('NAU', 143, 28)
  g.fillStyle = '#191e29'
  g.fillText('2-1', 96, 28)
  g.fillStyle = 'rgba(255,255,255,.74)'
  g.fillText('CH 04', 291, 28)
}).image

const reflection = canvasMap(384, 288, g => {
  const edge = g.createRadialGradient(192, 144, 74, 192, 144, 228)
  edge.addColorStop(0, 'rgba(0,14,33,0)')
  edge.addColorStop(1, 'rgba(0,9,20,.77)')
  g.fillStyle = edge
  g.fillRect(0, 0, 384, 288)
  g.fillStyle = 'rgba(0,5,27,.16)'
  for (let y = 0; y < 288; y += 3) g.fillRect(0, y, 384, 1)
  const shine = g.createLinearGradient(0, 0, 54, 130)
  shine.addColorStop(0, 'rgba(216,255,255,.46)')
  shine.addColorStop(1, 'rgba(211,239,255,0)')
  g.fillStyle = shine
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(342, 0)
  g.quadraticCurveTo(90, 46, 0, 180)
  g.fill()
}).image

const formation = [[24,149], [74,75], [64,133], [75,211], [128,63], [126,172], [135,234], [172,114], [215,205], [253,92], [291,167]]
function paintMatch(g, t) {
  g.drawImage(field, 0, 0)
  g.fillStyle = '#fff'
  g.font = 'bold 14px monospace'
  g.fillText('37:' + String(Math.floor(t) % 60).padStart(2, '0'), 184, 27)
  const x = 192 + Math.sin(t * 0.48) * 106
  const y = 148 + Math.sin(t * 1.13) * 45
  for (const side of [1, -1]) {
    formation.forEach(([a, b], i) => {
      const px = i === 7 ? x - side * (9 + 12 * (1 + Math.sin(t * 2.3))) :
        192 + side * (a - 192) + (i ? 18 * Math.sin(t * 0.54 + i) : 0)
      const py = i === 7 ? y + 9 * Math.cos(t * 2 + side) :
        149 + side * (b - 149) + 13 * Math.sin(t * 1.4 + a)
      g.fillStyle = '#11322677'
      g.fillRect(px - 3, py + 3, 13, 4)
      g.fillStyle = '#162737'
      g.fillRect(px - 3, py, 6, 5)
      g.fillStyle = !i ? '#ffcc26' : side > 0 ? '#f44638' : '#e5eddd'
      g.fillRect(px - 5, py - 6, 10, 8)
      g.fillStyle = '#351f19'
      g.fillRect(px - 2, py - 9, 4, 4)
    })
  }
  g.beginPath()
  g.arc(x, y, 4, 0, 2 * Math.PI)
  g.fillStyle = 'white'
  g.fill()
  g.strokeStyle = '#253238'
  g.stroke()
  g.drawImage(reflection, 0, 0)
}

function Picture() {
  const last = useRef(-1)
  const map = useMemo(() => {
    const texture = canvasMap(384, 288, g => paintMatch(g, 0))
    texture.anisotropy = 1
    return texture
  }, [])
  useEffect(() => () => map.dispose(), [map])
  useFrame(({ clock }) => {
    if (timeState.t < 0.5 || document.hidden) return
    const tick = Math.floor(clock.elapsedTime * 12)
    if (tick === last.current) return
    last.current = tick
    paintMatch(map.image.getContext('2d'), tick / 12)
    map.needsUpdate = true
  })
  return (
    <mesh geometry={glass} position={[-0.098, 0.012, 0.164]}>
      <meshBasicMaterial map={map} color={[1.18, 1.28, 1.24]} toneMapped={false} />
    </mesh>
  )
}

const fascia = canvasMap(192, 600, g => {
  g.fillStyle = '#282723'
  g.fillRect(0, 0, 192, 600)
  g.textAlign = 'center'
  g.fillStyle = '#eeddbb'
  g.font = 'bold italic 25px Georgia'
  g.fillText('Dellanio', 96, 35)
  g.font = 'bold 14px monospace'
  for (const y of [136, 306]) {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6
      g.fillText(y === 136 ? String(i + 2) : '•', 96 + 75 * Math.sin(a), y + 5 - 75 * Math.cos(a))
    }
  }
  for (let i = 0; i < 13; i++) {
    g.fillStyle = '#0a0908'
    g.fillRect(18, 397 + i * 11, 156, 7)
    g.fillStyle = '#665f50'
    g.fillRect(18, 404 + i * 11, 156, 1)
  }
  g.fillStyle = '#e6d4b0'
  g.fillText('COLOR', 132, 577)
})

export function Tv() {
  return (
    <Morph phase="night" delay={0.06} {...LAYOUT.tv}>
      <Hotspot id="tv" label="TV de tubo" marker={[0, 0.51, 0.2]}>
        <Box size={[0.73, 0.5, 0.31]} radius={0.065} color={black} position={[0, 0, -0.33]} />
        <Box size={[1, 0.65, 0.37]} radius={0.036} position={[0, 0, -0.077]}
          mat={{ map: woodTexture(), roughness: 0.39, emissive: '#ad6740', emissiveMap: woodTexture(), emissiveIntensity: 0.7 }} />
        <Box size={[0.961, 0.609, 0.038]} radius={0.018} color={brass} mat={trim} position={[0, 0, 0.107]} />
        <Box size={[0.94, 0.588, 0.028]} radius={0.012} color={black} position={[0, 0, 0.123]} />
        <Box size={[0.707, 0.538, 0.036]} radius={0.017} color="#867a68" mat={trim} position={[-0.098, 0.012, 0.135]} />
        <Box size={[0.686, 0.516, 0.033]} radius={0.016} color="#121417" position={[-0.098, 0.012, 0.146]} />
        <Picture />
        <Box size={[0.087, 0.014, 0.005]} radius={0.002} color={brass} mat={trim} position={[-0.098, -0.271, 0.142]} />
        <mesh position={[0.36, 0, 0.139]}>
          <planeGeometry args={[0.18, 0.56]} />
          <meshStandardMaterial map={fascia} emissiveMap={fascia} emissive="#ffedd2" emissiveIntensity={0.55} />
        </mesh>
        {[0.153, -0.006].map((y, i) => (
          <group key={y} position={[0.36, y, 0.144]}>
            <Cyl r={0.053} h={0.027} rotation={front} color={brass} mat={trim} />
            <Cyl r={0.044} h={0.035} rotation={front} color={black} />
            <group rotation-z={i ? -0.9 : 0.53}>
              <Box size={[0.017, 0.082, 0.021]} radius={0.004} color="#574e40" mat={{ emissive: '#483527' }} position={[0, 0, 0.022]} />
              <Box size={[0.006, 0.022, 0.002]} color="#fff3cd" mat={{ emissive: '#fff3cd', emissiveIntensity: 0.48 }} position={[0, 0.027, 0.034]} />
            </group>
          </group>
        ))}
        <Cyl r={0.009} h={0.008} rotation={front} position={[0.309, -0.254, 0.142]} mat={{ emissive: '#ff4c13', emissiveIntensity: 3 }} />
        <Box size={[0.72, 0.038, 0.23]} position={[0, 0.344, -0.07]} color={black} />
        {[-0.26, 0.26].map(x => (
          <Cyl key={x} r={0.019} h={0.79} position={[x, 0.757, -0.07]} color={black} />
        ))}
        <PhaseLight slot={2} phase="night" position={[0, 0.1, -0.42]} color="#7df0ae" intensity={1.2} distance={4.2} />
      </Hotspot>
    </Morph>
  )
}
