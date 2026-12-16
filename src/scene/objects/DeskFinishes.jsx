import React from 'react'
import * as THREE from 'three'
import { Box, Cyl } from '../primitives'
import { LAYOUT } from '../layout'
import { canvasMap } from './sideboardFinish'

// A single tile of milled wool. Flecks stay soft as the grazing angle increases.
const felt = canvasMap(256, 256, g => {
  g.fillStyle = '#414040'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 17000; i++) {
    g.fillStyle = i % 2 ? '#b1aaa12e' : '#11111170'
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random(), 1)
  }
})
felt.wrapS = felt.wrapT = THREE.RepeatWrapping
felt.repeat.set(3, 1.5)
const cork = canvasMap(128, 128, g => {
  g.fillStyle = '#bd874c'
  g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 3400; i++) {
    g.fillStyle = ['#7b442895', '#562e1855', '#ffdc9a99'][i % 3]
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, Math.random() * 3)
  }
})

export function DeskMat({ children }) {
  return (
    <>
      <Box radius={0.001} size={[1.078, 0.0024, 0.536]} position={[0.012, 0.0012, 0.274]}
        mat={{ map: felt, roughness: 0.92 }} shadows={false} />
      <group position-y={0.0024}>{children}</group>
    </>
  )
}

export function Coaster({ children }) {
  return (
    <group position={[-0.62, 0, 0.18]}>
      <Cyl r={0.065} h={0.006} seg={40} position-y={0.003} mat={{ map: cork, roughness: 0.94 }} />
      <group position-y={0.006}>{children}</group>
    </group>
  )
}

// Rows weave alternately in front of and behind the uprights.
const wicker = canvasMap(256, 128, g => {
  g.fillStyle = '#4f301b'
  g.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 8; i++) {
    g.fillStyle = '#93633c'
    g.fillRect(32 * i + 9, 0, 14, 128)
  }
  for (let row = 0; row < 8; row++) {
    const y = row * 16
    const reed = g.createLinearGradient(0, y, 0, y + 15)
    reed.addColorStop(0, '#af7343')
    reed.addColorStop(0.24, '#edc289')
    reed.addColorStop(0.6, '#cc975d')
    reed.addColorStop(1, '#7a4926')
    g.fillStyle = reed
    g.fillRect(0, y, 256, 15)
    for (let i = 0; i < 8; i++) {
      const shade = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0)
      const dark = (row + i) % 2
      shade.addColorStop(0, '#421e0033')
      shade.addColorStop(0.5, dark ? '#421e0099' : '#ffeeb322')
      shade.addColorStop(1, '#421e0033')
      g.fillStyle = shade
      g.fillRect(32 * i, y, 32, 15)
    }
  }
})
wicker.wrapS = wicker.wrapT = THREE.RepeatWrapping
wicker.repeat.set(7, 5)
const cable = new THREE.CatmullRomCurve3([
  [-0.28, 0, 0], [-0.36, -0.05, 0], [-0.52, -0.07, 0], [-0.74, 0.01, 0],
].map(p => new THREE.Vector3(...p)))

export function UnderDesk() {
  return (
    <>
      <group position={[-0.92, 0.017, 0.12]} scale={LAYOUT.desk.scale.map(s => 1 / s)}>
        <mesh position-y={0.167} castShadow receiveShadow>
          <cylinderGeometry args={[0.148, 0.123, 0.334, 32, 1, true]} />
          <meshStandardMaterial map={wicker} roughness={0.86} side={THREE.DoubleSide} />
        </mesh>
        {[0.01, 0.322, 0.334].map(y => (
          <mesh key={y} position-y={y} rotation-x={Math.PI / 2} receiveShadow>
            <torusGeometry args={[y < 0.02 ? 0.123 : 0.148, 0.006, 6, 36]} />
            <meshStandardMaterial color="#bf8b52" roughness={0.84} />
          </mesh>
        ))}
        <Cyl r={0.124} h={0.01} position-y={0.005} color="#593724" />
        <mesh rotation-x={-Math.PI / 2} position-y={0.0006}>
          <circleGeometry args={[0.134, 32]} />
          <meshBasicMaterial color="#261608" transparent opacity={0.53} depthWrite={false} />
        </mesh>
      </group>
      <group position={[0, 0.684, -0.535]}>
        <Box size={[0.56, 0.082, 0.055]} radius={0.008} color="#343231" />
        {[-0.19, -0.095, 0, 0.095, 0.19].map(x => (
          <Cyl key={x} r={0.027} h={0.005} position={[x, 0, 0.028]} rotation-x={Math.PI / 2} color="#161616" />
        ))}
        <mesh receiveShadow>
          <tubeGeometry args={[cable, 12, 0.006, 6]} />
          <meshStandardMaterial color="#191817" />
        </mesh>
      </group>
    </>
  )
}
