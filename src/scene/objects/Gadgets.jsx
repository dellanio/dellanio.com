import React from 'react'
import { Box, Cyl, Panel, Hotspot } from '../primitives'
import { tabletTexture, woodTexture } from '../textures'

const CAPSULE_COLORS = ['#c0392b', '#2e86c1', '#d4ac0d', '#7d3c98', '#1e8449', '#a04000', '#212f3d', '#b9770e']

// Open wooden box of coffee capsules, lid tipped back.
export function CapsuleBox(props) {
  const w = 0.3
  const d = 0.2
  return (
    <group {...props}>
      <Box size={[w, 0.012, d]} position={[0, 0.006, 0]}>
        <meshStandardMaterial map={woodTexture()} color="#f6d2ad" roughness={0.6} />
      </Box>
      {[
        [[w, 0.07, 0.012], [0, 0.041, d / 2 - 0.006]],
        [[w, 0.07, 0.012], [0, 0.041, -d / 2 + 0.006]],
        [[0.012, 0.07, d], [w / 2 - 0.006, 0.041, 0]],
        [[0.012, 0.07, d], [-w / 2 + 0.006, 0.041, 0]],
      ].map(([size, position], i) => (
        <Box key={i} size={size} position={position}>
          <meshStandardMaterial map={woodTexture()} color="#f6d2ad" roughness={0.6} />
        </Box>
      ))}
      <group position={[0, 0.076, -d / 2]} rotation={[-1.9, 0, 0]}>
        <Box size={[w, 0.012, d]} position={[0, 0, d / 2]}>
          <meshStandardMaterial map={woodTexture()} color="#f6d2ad" roughness={0.6} />
        </Box>
      </group>
      {Array.from({ length: 4 }, (_, j) =>
        Array.from({ length: 6 }, (_, i) => (
          <group key={`${i}-${j}`} position={[-0.11 + i * 0.044, 0.058, -0.066 + j * 0.044]}>
            <Cyl r={0.019} rTop={0.012} h={0.022} seg={16} color={CAPSULE_COLORS[(i * 3 + j * 5) % CAPSULE_COLORS.length]} position={[0, 0.011, 0]} mat={{ metalness: 0.7, roughness: 0.3 }} />
            <Cyl r={0.02} h={0.003} seg={16} color="#c9c9c9" position={[0, 0.001, 0]} mat={{ metalness: 0.8, roughness: 0.3 }} />
          </group>
        )),
      )}
    </group>
  )
}

// Tablet on a stand showing a live dashboard. It is the contact hotspot.
export function Tablet(props) {
  return (
    <group {...props}>
      <Hotspot id="contato" label="Contato" marker={[0, 0.42, 0]}>
        <Box size={[0.12, 0.012, 0.1]} position={[0, 0.006, -0.02]} color="#3a3a3a" mat={{ metalness: 0.7, roughness: 0.3 }} />
        <Box size={[0.02, 0.14, 0.012]} position={[0, 0.07, -0.05]} rotation={[-0.35, 0, 0]} color="#3a3a3a" mat={{ metalness: 0.7, roughness: 0.3 }} />
        <group position={[0, 0.17, -0.02]} rotation={[-0.3, 0, 0]}>
          <Box radius={0.01} size={[0.34, 0.24, 0.012]} color="#111" mat={{ roughness: 0.3 }} />
          <Panel size={[0.32, 0.22]} map={tabletTexture()} lit position={[0, 0, 0.0065]} />
        </group>
      </Hotspot>
    </group>
  )
}

