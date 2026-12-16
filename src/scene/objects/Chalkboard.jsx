import React from 'react'
import { Box, Morph, Hotspot } from '../primitives'
import { LAYOUT } from '../layout'
import { Backlight } from './AccentLights'
import { chalkTexture, woodTexture } from '../textures'

const vertical = woodTexture().clone()
vertical.repeat.set(0.21, 1)
const horizontal = vertical.clone()
horizontal.center.set(0.5, 0.5)
horizontal.rotation = Math.PI / 2

// Same spot as the portfolio board: the menu of services, boteco style.
export function Chalkboard() {
  const slate = chalkTexture()
  return (
    <Morph phase="night" delay={0.08} {...LAYOUT.chalkboard}>
      <Backlight fixture="menu" />
      <Hotspot id="cardapio" label="Cardápio de serviços" marker={[0, 0.78, 0.15]}>
        {/* varnished wood frame around the slate, proportioned like the reference board */}
        <Box size={[1.5, 1.26, 0.03]} position={[0, 0, 0.015]} color="#5c3a1f" />
        <mesh position={[0, 0, 0.032]}>
          <planeGeometry args={[1.36, 1.13]} />
          <meshStandardMaterial map={slate} roughness={0.96} emissiveMap={slate} emissive="#fff5db" emissiveIntensity={0.12} />
        </mesh>
        {[
          [[1.36, 0.07, 0.05], [0, 0.595, 0.04]],
          [[1.36, 0.07, 0.05], [0, -0.595, 0.04]],
          [[0.07, 1.26, 0.05], [-0.715, 0, 0.04]],
          [[0.07, 1.26, 0.05], [0.715, 0, 0.04]],
        ].map(([size, position], i) => (
          <Box key={i} radius={0.009} size={size} position={position}
            mat={{ map: i < 2 ? horizontal : vertical, roughness: 0.47 }} />
        ))}
      </Hotspot>
    </Morph>
  )
}
