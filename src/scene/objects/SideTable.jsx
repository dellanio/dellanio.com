import React, { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Box } from '../primitives'
import { Wood } from '../Wood'
import { Coaster, WaterGlass } from './Glassware'
import { flatPrint, paper } from './prints'

// The reading corner's oak table after the photo: two shelves between square
// legs, a phone and a glass of water on top, magazines underneath.
const W = 0.6, D = 0.4, H = 0.55, LEG = 0.052

function Magazine({ cover, size = [0.21, 0.006, 0.28], ...props }) {
  const face = useMemo(() => flatPrint(cover, size[0], size[2]).rotateX(-Math.PI / 2), [cover])
  return (
    <group {...props}>
      <Box size={size} position={[0, size[1] / 2, 0]} color="#d9d3c6" mat={{ roughness: 0.9 }} />
      <mesh geometry={face} material={paper()} position={[0, size[1] + 0.0004, 0]} receiveShadow />
    </group>
  )
}

function Phone(props) {
  return (
    <group {...props}>
      <RoundedBox args={[0.154, 0.0084, 0.074]} radius={0.004} smoothness={3} position={[0, 0.0042, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1b1c1f" metalness={0.75} roughness={0.34} />
      </RoundedBox>
      <mesh position={[0, 0.0086, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.147, 0.067]} />
        <meshStandardMaterial color="#050507" roughness={0.06} />
      </mesh>
    </group>
  )
}

export function SideTable(props) {
  const x = W / 2 - LEG / 2 - 0.006, z = D / 2 - LEG / 2 - 0.006
  const oak = 'oak'
  return (
    <group {...props}>
      <Wood tone={oak} size={[W, 0.03, D]} position={[0, H - 0.015, 0]} />
      {[-1, 1].map((s) => [-1, 1].map((q) => <Wood tone={oak} key={`${s}${q}`} size={[LEG, H - 0.03, LEG]} position={[s * x, (H - 0.03) / 2, q * z]} />))}
      {[-1, 1].map((s) => (
        <React.Fragment key={s}>
          <Wood tone={oak} size={[2 * x - LEG, 0.07, 0.02]} position={[0, H - 0.065, s * (z + 0.012)]} />
          <Wood tone={oak} size={[0.02, 0.07, 2 * z - LEG]} position={[s * (x + 0.012), H - 0.065, 0]} />
        </React.Fragment>
      ))}
      {[0.285, 0.055].map((y) => <Wood tone={oak} key={y} size={[W - 0.03, 0.034, D - 0.03]} position={[0, y, 0]} />)}
      <group position={[0, H, 0]}>
        <Phone position={[-0.13, 0, 0.055]} rotation={[0, 0.24, 0]} />
        <Coaster position={[0.125, 0, -0.02]} />
        <WaterGlass position={[0.127, 0.0066, -0.021]} />
      </group>
      <group position={[-0.03, 0.302, 0.03]}>
        <Magazine cover="cover_1" rotation={[0, 1.35, 0]} />
        <Magazine cover="cover_0" position={[0.012, 0.006, 0.004]} rotation={[0, 1.72, 0]} />
        <Magazine cover="cover_2" position={[0.03, 0.012, 0.012]} rotation={[0, 1.5, 0]} size={[0.16, 0.005, 0.22]} />
      </group>
    </group>
  )
}
