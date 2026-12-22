import React from 'react'
import * as THREE from 'three'
import { Box, Cyl, Morph, Hotspot, PhaseLight } from '../primitives'
import { LAYOUT } from '../layout'
import { StudioComputer } from './StudioComputer'
import { appleMark } from '../macDesktop'
import { Model } from '../Model'
import { DeskLamp } from './CoffeeCorner'
import { DeskPeripherals } from './DeskPeripherals'
import { PencilCup } from './PencilCup'
import { DeskBooks } from './DeskBooks'
import { DeskMat, Coaster, UnderDesk } from './DeskFinishes'

const WOOD = '#6b4226'
const METAL = '#2b2b2b'

// Glazed ceramic mug: lathe-turned body with a real wall and rounded lip,
// coffee inside and a C handle (a half torus) meeting the side.
const MUG_PROFILE = [
  [0, 0], [0.038, 0], [0.0425, 0.004], [0.044, 0.012], [0.044, 0.096], [0.0436, 0.1], [0.041, 0.1012],
  [0.0395, 0.0985], [0.0395, 0.012], [0, 0.009],
].map(([x, y]) => new THREE.Vector2(x, y))
const mugGeometry = new THREE.LatheGeometry(MUG_PROFILE, 48)
const CERAMIC = { color: '#eceae4', roughness: 0.22 }

function Mug(props) {
  return (
    <group {...props}>
      <mesh geometry={mugGeometry} castShadow receiveShadow>
        <meshStandardMaterial {...CERAMIC} side={THREE.DoubleSide} />
      </mesh>
      <Cyl r={0.0396} h={0.002} seg={48} color="#2a1a10" position={[0, 0.084, 0]} mat={{ roughness: 0.12 }} />
      <mesh position={[0.042, 0.053, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[1.12, 1, 1]} castShadow>
        <torusGeometry args={[0.025, 0.0065, 12, 32, Math.PI]} />
        <meshStandardMaterial {...CERAMIC} />
      </mesh>
    </group>
  )
}

function DeskTop() {
  return (
    <group>
      <Box radius={0.03} size={[2.6, 0.07, 1.25]} position={[0, 0.76, 0]} color={WOOD} mat={{ roughness: 0.6 }} />
      {/* steel trestle legs */}
      {[-1.15, 1.15].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Box size={[0.06, 0.725, 0.06]} position={[0, 0.3625, 0.5]} color={METAL} />
          <Box size={[0.06, 0.725, 0.06]} position={[0, 0.3625, -0.5]} color={METAL} />
          <Box size={[0.06, 0.06, 1.06]} position={[0, 0.03, 0]} color={METAL} />
          <Box size={[0.06, 0.06, 1.06]} position={[0, 0.7, 0]} color={METAL} />
        </group>
      ))}
    </group>
  )
}

function Clutter() {
  return (
    <group position={[0, 0.795, 0]}>
      <StudioComputer logo={appleLogoTexture()} />
      <DeskMat>
        <DeskPeripherals logo={appleLogoTexture()} />
        <Box radius={0.006} size={[0.3, 0.025, 0.22]} position={[-0.32, 0.013, 0.38]} rotation={[0, 0.15, 0]} color="#1f1f1f" />
        <Cyl r={0.006} h={0.16} color="#c0a060" position={[-0.3, 0.032, 0.37]} rotation={[0, 0, Math.PI / 2]} />
      </DeskMat>
      <Coaster><Mug rotation={[0, -0.88, 0]} /></Coaster>
      <PencilCup position={[0.75, 0, -0.25]} />
      <DeskBooks />
      {/* small succulent (Poly Haven) */}
      <Model name="succulent" position={[1.08, 0, -0.38]} scale={0.9} />

    </group>
  )
}

// Keep the original oak top and trestles. Suppress the baked-in monitor
// on the cloned desk only, including its invisible pointer targets.
function omitDisplay(mesh) {
  mesh.visible = false
  mesh.raycast = () => null
}
const DESK_MESHES = {
  aluminium: omitDisplay, monitor_back: omitDisplay, monitor_bezel: omitDisplay, screen: omitDisplay,
}

export function Desk() {
  return (
    <Morph phase="day" {...LAYOUT.desk}>
      {/* the display's top edge is at 1.71: the diamond floats clear of it, even enlarged on hover */}
      <Hotspot id="curriculo" label="Currículo" marker={[0, 1.88, -0.3]}>
        <Model name="desk" meshes={DESK_MESHES} fallback={<DeskTop />} />
        <Clutter />
        <UnderDesk />
        <PhaseLight slot={0} phase="day" position={[0, 1.21, -0.06]} color="#b5deff" intensity={0.13} distance={1.1} />
      </Hotspot>
    </Morph>
  )
}

function OfficeChairFallback() {
  return (
    <>
      <Box radius={0.03} size={[0.52, 0.07, 0.5]} position={[0, 0.5, 0]} color="#222" />
      <Box radius={0.024} size={[0.5, 0.62, 0.05]} position={[0, 0.88, 0.27]} rotation={[-0.12, 0, 0]} color="#1b1b1b" />
      {[-0.29, 0.29].map((x) => (
        <Box key={x} size={[0.05, 0.04, 0.32]} position={[x, 0.68, 0.02]} color="#222" />
      ))}
      <Cyl r={0.03} h={0.4} color="#888" position={[0, 0.27, 0]} mat={{ metalness: 0.7, roughness: 0.3 }} />
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2
        return (
          <group key={i} rotation={[0, a, 0]}>
            <Box size={[0.03, 0.03, 0.3]} position={[0, 0.07, 0.15]} color="#333" />
            <Cyl r={0.025} h={0.03} color="#111" position={[0, 0.03, 0.29]} rotation={[0, 0, Math.PI / 2]} />
          </group>
        )
      })}
    </>
  )
}

// The black desk lamp at the left-hand end of the desk, behind the cockatiel's
// turning point, its head leaning out over the front edge. Its own group: the desk's non-uniform scale would distort it.
export function DeskLampOnDesk() {
  const top = 0.795 * LAYOUT.desk.scale[1]
  return (
    <Morph phase="day" delay={0.06} position={LAYOUT.desk.position} rotation={LAYOUT.desk.rotation}>
      <DeskLamp position={[-1.06, top, -0.36]} rotation={[0, -1.25, 0]} />
    </Morph>
  )
}

let appleLogo
function appleLogoTexture() {
  if (appleLogo) return appleLogo
  const c = document.createElement('canvas')
  c.width = 100
  c.height = 110
  const g = c.getContext('2d')
  appleMark(g)
  appleLogo = new THREE.CanvasTexture(c)
  appleLogo.colorSpace = THREE.SRGBColorSpace
  return appleLogo
}

export function OfficeChair() {
  return (
    <Morph phase="day" delay={0.05} {...LAYOUT.chair}>
      <Model name="officeChair" fallback={<OfficeChairFallback />} />
    </Morph>
  )
}

// Chunky jute/sisal rug: rows of twisted cords in a herringbone (our own
// generated colour + normal maps, about 48 cm per tile) inside a cotton binding.
const RUG = [3.8, 2.8]
// Plain sisal colour until the maps arrive (an unloaded map samples black).
let jute
function juteMaterial() {
  if (!jute) {
    jute = new THREE.MeshPhysicalMaterial({ color: '#b39468', sheen: 0.22, sheenColor: new THREE.Color('#ecd6ac'), roughness: 0.96, normalScale: new THREE.Vector2(0.75, 0.75) })
    const load = (url, key) =>
      new THREE.TextureLoader().load(url, (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.repeat.set((RUG[0] - 0.1) / 0.48, (RUG[1] - 0.1) / 0.48)
        t.anisotropy = 8
        if (key === 'map') {
          t.colorSpace = THREE.SRGBColorSpace
          jute.color.set('#ffffff')
        }
        jute[key] = t
        jute.needsUpdate = true
      })
    load('/textures/jute_diff.jpg', 'map')
    load('/textures/jute_normal.jpg', 'normalMap')
  }
  return jute
}

export function Rug() {
  return (
    <Morph phase="day" delay={0.1} {...LAYOUT.rug}>
      <mesh position={[0, 0.001, 0]} rotation-x={-Math.PI / 2} raycast={() => null}>
        <planeGeometry args={[RUG[0] + 0.04, RUG[1] + 0.04]} />
        <meshBasicMaterial color="#1d1208" opacity={0.42} transparent depthWrite={false} />
      </mesh>
      <Box radius={0.006} size={[RUG[0], 0.014, RUG[1]]} position={[0, 0.007, 0]} color="#8f7350" shadows={false} mat={{ roughness: 1 }} />
      <mesh position={[0, 0.0145, 0]} rotation={[-Math.PI / 2, 0, 0]} material={juteMaterial()} receiveShadow>
        <planeGeometry args={[RUG[0] - 0.1, RUG[1] - 0.1]} />
      </mesh>
    </Morph>
  )
}
