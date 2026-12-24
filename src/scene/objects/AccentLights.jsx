import React from 'react'
import * as THREE from 'three'
import { Box, Cyl, Morph, PhaseLight } from '../primitives'
import { canvasMap } from './sideboardFinish'

// Round the falloff around all four corners so no rectangular cutoff is
// visible when the camera flies right up to the portfolio.
function halo(width, height, [outer, inner] = ['#ffdcaebd', '#fff3d9ea']) {
  const pad = 0.24
  const w = width + 2 * pad, h = height + 2 * pad
  const map = canvasMap(Math.ceil(w * 128), Math.ceil(h * 128), g => {
    for (const [radius, color] of [[11, outer], [5, inner]]) {
      g.filter = 'blur(' + radius + 'px)'
      g.fillStyle = color
      g.fillRect(pad * 128, pad * 128, width * 128, height * 128)
    }
  })
  return { size: [w, h], map }
}
const halos = {
  portfolio: halo(2.56, 1.32),
  books: halo(1.14, 0.08),
  bottles: halo(1.31, 0.08, ['#ffb957bd', '#ffe5a7ea']), // amber, for the bar
}

// Wall-facing bounce with no light or shadow pass. Keep it within the
// corresponding Morph so the shelf and its illumination leave together.
export function Backlight({ fixture }) {
  const { size, map } = halos[fixture]
  const shelf = fixture === 'books' || fixture === 'bottles'
  const night = fixture === 'bottles'
  return (
    <>
      <mesh position={shelf ? [0, 1.54, -0.138] : [0, 0, -0.012]} raycast={() => null}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={map} transparent depthWrite={false} opacity={night ? 0.88 : 0.68}
          blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {shelf && (
        <Box size={[night ? 1.19 : 1.06, 0.007, 0.014]} position={[0, 1.527, -0.073]} shadows={false}>
          <meshBasicMaterial color={night ? [2.45, 1.61, 0.74] : [2.2, 1.8, 1.25]} />
        </Box>
      )}
      {night && <object3D position={[0, 1.515, -0.06]} userData={{ strip: { length: size[0] - 0.5, power: [0.34, 0.2, 0.08] } }} />}
    </>
  )
}

const enamel = { roughness: 0.54, metalness: 0.56 }
const brass = { roughness: 0.32, metalness: 0.73 }
const neck = new THREE.CatmullRomCurve3([
  [0, 1, 0], [0, 1.26, 0], [0.008, 1.37, 0.025], [0.04, 1.43, 0.12], [0.071, 1.45, 0.216],
].map(p => new THREE.Vector3(...p)))

export function ReadingLamp() {
  return (
    <Morph phase="day" delay={0.03} position={[-1.24, 0, -1.52]}>
      <Cyl r={0.127} rTop={0.115} h={0.026} position-y={0.013} color="#292828" mat={enamel} />
      <Cyl r={0.012} h={1.02} position-y={0.53} color="#292828" mat={enamel} />
      <Cyl r={0.019} h={0.065} position-y={1.02} color="#dfad65" mat={brass} />
      <mesh castShadow receiveShadow>
        <tubeGeometry args={[neck, 18, 0.011, 10]} />
        <meshStandardMaterial color="#dfad65" {...brass} />
      </mesh>
      <group position={[0.071, 1.45, 0.216]} rotation={[-0.57, 0, 0.22]}>
        <Cyl r={0.037} h={0.082} position-y={-0.014} color="#dfad65" mat={brass} />
        <Cyl r={0.114} rTop={0.05} h={0.137} position-y={-0.119} color="#292828" mat={enamel} seg={36} />
        <Cyl r={0.114} h={0.005} position-y={-0.189} color="#dfad65" mat={brass} seg={36} />
        <Cyl r={0.05} h={0.006} position-y={-0.048} color="#ffeecb" castShadow={false}
          mat={{ emissive: '#ffc779', emissiveIntensity: 1.35 }} />
        <mesh position-y={-0.192} rotation-x={Math.PI / 2}>
          <circleGeometry args={[0.105, 36]} />
          <meshBasicMaterial color={[2.45, 2, 1.4]} toneMapped={false} />
        </mesh>
      </group>
      <PhaseLight slot={2} phase="day" position={[0.114, 1.274, 0.322]} color="#ffe3bc" distance={1.55} intensity={0.69} />
    </Morph>
  )
}
