import React, { useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Box, Cyl, Merge, PhaseLight } from '../primitives'
import { smooth, timeState } from '../state'
import { canvasMap, reflections } from './sideboardFinish'

// Round the falloff around all four corners so no rectangular cutoff is
// visible when the camera flies right up to the menu or portfolio.
function halo(width, height) {
  const pad = 0.24
  const w = width + 2 * pad, h = height + 2 * pad
  const map = canvasMap(Math.ceil(w * 128), Math.ceil(h * 128), g => {
    for (const [radius, color] of [[11, '#ffb957bd'], [5, '#ffe5a7ea']]) {
      g.filter = 'blur(' + radius + 'px)'
      g.fillStyle = color
      g.fillRect(pad * 128, pad * 128, width * 128, height * 128)
    }
  })
  return { size: [w, h], map }
}
const halos = {
  portfolio: halo(2.56, 1.32),
  menu: halo(1.5, 1.26),
  books: halo(1.14, 0.08),
  bottles: halo(1.31, 0.08),
}

// Wall-facing bounce with no light or shadow pass. Keep it within the
// corresponding Morph so the shelf and its illumination leave together.
export function Backlight({ fixture }) {
  const { size, map } = halos[fixture]
  const shelf = fixture === 'books' || fixture === 'bottles'
  const night = fixture === 'menu' || fixture === 'bottles'
  return (
    <>
      <mesh position={shelf ? [0, 1.54, -0.138] : [0, 0, -0.012]} raycast={() => null}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={map} transparent depthWrite={false} opacity={night ? 0.88 : 0.68}
          blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {shelf && (
        <Box size={[night ? 1.19 : 1.06, 0.007, 0.014]} position={[0, 1.527, -0.073]} shadows={false}>
          <meshBasicMaterial color={[2.45, 1.61, 0.74]} />
        </Box>
      )}
    </>
  )
}

const enamel = { roughness: 0.54, metalness: 0.56, envMap: reflections }
const brass = { roughness: 0.32, metalness: 0.73, envMap: reflections, envMapIntensity: 1.45 }
const neck = new THREE.CatmullRomCurve3([
  [0, 1, 0], [0, 1.26, 0], [0.008, 1.37, 0.025], [0.04, 1.43, 0.12], [0.071, 1.45, 0.216],
].map(p => new THREE.Vector3(...p)))

const lampBase = new THREE.Vector3(-1.24, 0, -1.52)
const barBase = new THREE.Vector3(-0.24, 0, -2.55)
const lampMouth = [0.114, 1.274, 0.322]
const nightYaw = -1.54
export const nightLampPosition = new THREE.Vector3(...lampMouth)
  .applyAxisAngle(new THREE.Vector3(0, 1, 0), nightYaw).add(barBase)

export function ReadingLamp() {
  const bulb = useRef()
  const swivel = useRef()
  useFrame(() => {
    // Move with the lounge swap so the shade clears the bar's glassware.
    const t = smooth((timeState.t - 0.24) / 0.52)
    swivel.current.position.lerpVectors(lampBase, barBase, t)
    swivel.current.rotation.y = nightYaw * t
    bulb.current.color.setRGB(2.6 + timeState.t, 1.82 + timeState.t * 0.5, 0.86)
  })
  return (
    <group position={lampBase} ref={swivel}>
      <Merge>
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
            <meshBasicMaterial ref={bulb} toneMapped={false} />
          </mesh>
        </group>
      </Merge>
      <PhaseLight slot={2} phase="day" position={lampMouth} color="#ffca80" distance={1.55} intensity={0.69} />
    </group>
  )
}
