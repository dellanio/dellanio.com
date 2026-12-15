import * as THREE from 'three'
import React, { useLayoutEffect, useRef } from 'react'
import { Box, Cyl, Panel, Morph, Hotspot, PhaseLight } from '../primitives'
import { LAYOUT } from '../layout'
import { signTexture, soccerTexture, posterTexture, paintedWoodTexture, paintedWoodBump } from '../textures'
import { Model } from '../Model'
import { TvVideo } from './TvVideo'


// Wide TV hanging from the ceiling on two rods, turned towards the room (as in the photo).
export function Tv({ on, focused }) {
  return (
    <Morph phase="night" delay={0.06} {...LAYOUT.tv}>
      <Hotspot id="tv" label="Demos & vídeos" marker={[0, 0.5, 0.2]}>
        <Box radius={0.03} size={[0.92, 0.6, 0.22]} color="#141414" mat={{ roughness: 0.45 }} />
        <Panel size={[0.82, 0.5]} map={soccerTexture()} lit position={[0, 0.01, 0.112]} />
        {on && <TvVideo size={[0.82, 0.5]} position={[0, 0.01, 0.114]} focused={focused} />}
        <Box size={[0.5, 0.03, 0.12]} position={[0, 0.315, -0.02]} color="#1c1c1c" />
        <Box size={[0.03, 0.55, 0.03]} position={[-0.22, 0.6, -0.02]} color="#1c1c1c" />
        <Box size={[0.03, 0.55, 0.03]} position={[0.22, 0.6, -0.02]} color="#1c1c1c" />
        <PhaseLight phase="night" position={[0, 0.1, -0.42]} color="#56ee99" intensity={2.3} distance={4.2} />
      </Hotspot>
    </Morph>
  )
}

// Calendar poster with a photo, where the window is by day.
export function NightPoster() {
  return (
    <Morph phase="night" delay={0.05} {...LAYOUT.poster}>
      <Panel size={[0.5, 0.66]} map={posterTexture()} />
    </Morph>
  )
}

// Cue rack: same spot as the day pegboard.
export function CueRack() {
  return (
    <Morph phase="night" delay={0.1} {...LAYOUT.cueRack}>
      <Model name="cueRack" />
    </Morph>
  )
}

export function NightSign() {
  return (
    <Morph phase="night" delay={0.14} {...LAYOUT.nightSign}>
      <Box radius={0.015} size={[1.5, 0.42, 0.04]} position={[0, 0, 0.02]} color="#efe3cc" />
      <Panel
        size={[1.44, 0.38]}
        map={signTexture('DELL BAR', { bg: '#efe3cc', fg: '#b3201c', border: '#3f7d3a', font: 'bold 150px Georgia, serif' })}
        position={[0, 0, 0.042]}
      />
    </Morph>
  )
}

// the GLBs' flat yellow, swapped for painted wood (the colour now comes from the
// texture); the table's re-exported material carries a ".001"
const PAINTED_WOOD = {
  color: new THREE.Color('#ffffff'),
  get map() {
    return paintedWoodTexture()
  },
  get bumpMap() {
    return paintedWoodBump()
  },
  bumpScale: 1.6,
  roughness: 0.58,
}
const WOOD_MATERIALS = { plastic_yellow: PAINTED_WOOD, 'plastic_yellow.001': PAINTED_WOOD }

function PlasticChair({ rotation = 0, ...props }) {
  return <Model name="plasticChair" materials={WOOD_MATERIALS} rotation={[0, rotation, 0]} {...props} />
}

// Amber long-neck after the reference photo: straight body with a bead under
// the shoulder and another above the heel, rounded shoulder, long tapering
// neck, a ring and the crown finish, and a crimped silver cap. No label.
// Profile traced from the photo in its pixels (radius, height from the
// photo's top), scaled to a 29 cm bottle.
const PX = 0.29 / 1435
const BOTTLE_PROFILE = [
  [0, 1450], [185, 1450], [203, 1436], [207, 1405], [207, 1300], [203, 1292], [207, 1284], [207, 760], [202, 752],
  [207, 744], [205, 680], [196, 630], [178, 590], [150, 560], [118, 540], [98, 520], [90, 450], [80, 330], [72, 200],
  [68, 150], [75, 135], [82, 116], [80, 96], [68, 82], [66, 70], [74, 58], [0, 58],
].map(([r, y]) => new THREE.Vector2(r * PX, (1450 - y) * PX))
const bottleGeometry = new THREE.LatheGeometry(BOTTLE_PROFILE, 40)
const CAP_Y = (1450 - 37) * PX
// a faint amber glow stands in for light passing through the glass
const amberGlass = new THREE.MeshPhysicalMaterial({
  color: '#4e1d08', emissive: '#6b2406', emissiveIntensity: 0.45, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6,
})
const capMetal = new THREE.MeshStandardMaterial({ color: '#d4d7db', metalness: 0.9, roughness: 0.28, flatShading: true })

// The 44 long-necks behind frosted glass share two indexed meshes. A
// 12-sided silhouette suffices at this distance. Table bottles stay detailed.
const stockGlass = new THREE.LatheGeometry(BOTTLE_PROFILE, 12)
const stockCap = new THREE.CylinderGeometry(86 * PX, 90 * PX, 40 * PX, 12).translate(0, CAP_Y, 0)

export function FridgeBottles({ rows, scale }) {
  const glass = useRef()
  const caps = useRef()
  const count = rows.length * 11
  useLayoutEffect(() => {
    const bottle = new THREE.Object3D()
    bottle.scale.set(...scale)
    let index = 0
    for (const y of rows) {
      for (const [n, z, yaw] of [[5, -0.08, 1.7], [6, 0.11, 2.3]]) {
        for (let i = 0; i < n; i++) {
          bottle.position.set((i - (n - 1) / 2) * 0.1, y + 0.005, z)
          bottle.rotation.y = i * yaw
          bottle.updateMatrix()
          glass.current.setMatrixAt(index, bottle.matrix)
          caps.current.setMatrixAt(index++, bottle.matrix)
        }
      }
    }
    for (const mesh of [glass.current, caps.current]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [rows, scale])
  return (
    <>
      <instancedMesh ref={glass} args={[stockGlass, amberGlass, count]} castShadow />
      <instancedMesh ref={caps} args={[stockCap, capMetal, count]} castShadow />
    </>
  )
}

export function BeerBottle(props) {
  return (
    <group {...props}>
      <mesh geometry={bottleGeometry} material={amberGlass} castShadow />
      {/* crown cap: 21 crimps around the skirt, flat top */}
      <mesh position={[0, CAP_Y, 0]} material={capMetal} castShadow>
        <cylinderGeometry args={[86 * PX, 90 * PX, 40 * PX, 21]} />
      </mesh>
    </group>
  )
}

// Copo americano: the small faceted tumbler, poured to a thin head of foam.
export function BeerGlass({ fill = 0.82, ...props }) {
  const h = 0.105
  const beer = h * fill
  return (
    <group {...props}>
      <mesh position={[0, h / 2, 0]} renderOrder={2}>
        <cylinderGeometry args={[0.036, 0.029, h, 12, 1, true]} />
        <meshStandardMaterial color="#f4fbff" transparent opacity={0.28} roughness={0.05} metalness={0.1} flatShading side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, beer / 2 + 0.004, 0]}>
        <cylinderGeometry args={[0.029 + 0.0066 * fill, 0.0275, beer, 12]} />
        <meshStandardMaterial color="#f5b532" emissive="#c27a0c" emissiveIntensity={0.55} roughness={0.2} />
      </mesh>
      <Cyl r={0.0345} rTop={0.035} h={0.012} seg={24} color="#fffaf0" position={[0, beer + 0.009, 0]} mat={{ roughness: 0.9 }} />
      <Cyl r={0.029} h={0.004} seg={24} color="#e9f3f6" position={[0, 0.002, 0]} mat={{ transparent: true, opacity: 0.5 }} />
    </group>
  )
}

// A glazed dish in the bottle's brown, with a mound of peanuts: shallow foot,
// flat well, rim rising to a rounded lip.
const PLATE_PROFILE = [
  [0, 0], [0.042, 0], [0.047, 0.003], [0.052, 0.006], [0.074, 0.008], [0.092, 0.017], [0.099, 0.024], [0.096, 0.027], [0.092, 0.024], [0.074, 0.014], [0.05, 0.011], [0, 0.011],
].map(([r, y]) => new THREE.Vector2(r, y))
const plateGeometry = new THREE.LatheGeometry(PLATE_PROFILE, 40)
const plateGlaze = new THREE.MeshPhysicalMaterial({ color: '#5a210a', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide })
const peanutShell = new THREE.MeshStandardMaterial({ color: '#c98e4a', roughness: 0.85 })
const PEANUTS = Array.from({ length: 11 }, (_, i) => {
  const a = i * 2.4
  const r = i === 0 ? 0 : 0.012 + 0.008 * (i % 4)
  return [Math.cos(a) * r, i < 4 ? 0.014 : 0.024, Math.sin(a) * r, a]
})

function Plate(props) {
  return (
    <group {...props}>
      <mesh geometry={plateGeometry} material={plateGlaze} castShadow receiveShadow />
      {PEANUTS.map(([x, y, z, a], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0.3, a, 0.5]} scale={[1.5, 0.9, 1]} material={peanutShell} castShadow>
          <sphereGeometry args={[0.0095, 8, 6]} />
        </mesh>
      ))}
    </group>
  )
}

function PlasticTable({ seats = [0, Math.PI / 2, Math.PI], ...props }) {
  return (
    <group {...props}>
      <Model name="plasticTable" materials={WOOD_MATERIALS} />
      <group position={[0, 0.735, 0]}>
        {/* a beer bottle, two glasses and a plate of peanuts */}
        <BeerBottle position={[0.05, 0, 0.05]} rotation={[0, 0.6, 0]} />
        <BeerGlass position={[-0.15, 0, 0.1]} />
        <BeerGlass position={[0.18, 0, -0.12]} fill={0.55} />
        <Plate position={[-0.08, 0, -0.15]} />
      </group>
      {seats.map((a, i) => (
        <PlasticChair key={i} position={[Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62]} rotation={a + Math.PI} />
      ))}
    </group>
  )
}

// "Senta aí": the informal contact corner, where the lounge is during the day.
export function PlasticTables() {
  return (
    <Morph phase="night" delay={0.03} {...LAYOUT.plastic}>
      <Hotspot id="mesa" label="Senta aí" marker={[0, 1.35, 0]}>
        {LAYOUT.plasticTables.map((t, i) => (
          <PlasticTable key={i} {...t} />
        ))}
      </Hotspot>
    </Morph>
  )
}

// Bare fluorescent tube over the bar.
export function FluorescentTube() {
  return (
    <Morph phase="night" delay={0.16} {...LAYOUT.tube}>
      {/* slim dark batten with a long warm tube, as in the reference */}
      <Box radius={0.01} size={[2.6, 0.04, 0.07]} color="#2b2622" mat={{ metalness: 0.5, roughness: 0.45 }} />
      <Cyl r={0.017} h={2.45} color="#ffd9a0" position={[0, -0.03, 0.025]} rotation={[0, 0, Math.PI / 2]} mat={{ emissive: '#ffcf8a', emissiveIntensity: 2.5 }} />
      {[-1.2, 1.2].map((x) => (
        <Cyl key={x} r={0.02} h={0.03} color="#2b2622" position={[x, -0.03, 0.025]} rotation={[0, 0, Math.PI / 2]} />
      ))}
    </Morph>
  )
}
