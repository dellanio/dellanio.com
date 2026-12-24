import * as THREE from 'three'
import React from 'react'
import { Box, Cyl, Panel, Morph, Hotspot } from '../primitives'
import { LAYOUT } from '../layout'
import { posterTexture, paintedWoodTexture, paintedWoodBump } from '../textures'
import { Model } from '../Model'
import { BeerGlass } from './BeerGlass'
import { BOTTLE_PROFILE, CAP_Y, PX } from './bottles'
import { finish, surfaceMaps } from '../render/surfaces'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { paper, wrappedPrint } from './prints'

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

// The painted board (render/bake/prints.py) in its wooden frame, under a brass
// picture lamp. The lamp's light is Lighting.jsx's corner spot.
const SIGN = {
  sign_wood: {
    get map() { return surfaceMaps('wood', [1, 2]).map },
    get normalMap() { return surfaceMaps('wood', [1, 2]).relief },
    color: new THREE.Color('#94402c'), roughness: 0.8, normalScale: new THREE.Vector2(1.4, 1.4), defines: { OFFICE_RELIEF: '' },
  },
  sign_iron: { color: new THREE.Color('#7d6a4c'), roughness: 0.42 },
  sign_brass: { color: new THREE.Color('#c08d3e'), roughness: 0.26 },
  sign_lamp: { color: new THREE.Color('#000000'), emissive: new THREE.Color(1, 0.7, 0.36), emissiveIntensity: 7, userData: { lamp: true } },
}
let board
function signBoard() {
  if (!board) {
    const { map, relief } = surfaceMaps('sign')
    finish((board = new THREE.MeshStandardMaterial()), { map, normalMap: relief, roughness: 1, normalScale: 1.6 }, { OFFICE_RELIEF: '' })
  }
  return board
}

export function NightSign() {
  return (
    <Morph phase="night" delay={0.14} {...LAYOUT.nightSign}>
      <mesh position={[0, 0, 0.022]} material={signBoard()} receiveShadow>
        <planeGeometry args={[1.36, 0.618]} />
      </mesh>
      <Model name="signFrame" materials={SIGN} />
      {/* the long lamp washes the wall round the board */}
      <object3D position={[0, 0.45, 0.2]} userData={{ strip: { length: 1, power: [0.5, 0.33, 0.15] } }} />
    </Morph>
  )
}

// the GLBs' flat yellow, swapped for painted wood (the colour now comes from the
// texture); the table's re-exported material carries a ".001"
const PAINTED_WOOD = {
  color: new THREE.Color('#ead9c4'), // old paint, less yellow than new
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

const bottleGeometry = new THREE.LatheGeometry(BOTTLE_PROFILE, 40)
// a faint amber glow stands in for light passing through the glass
const amberGlass = new THREE.MeshPhysicalMaterial({
  color: '#35140a', emissive: '#6b2406', emissiveIntensity: 0.035, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6,
})
const capMetal = new THREE.MeshStandardMaterial({ color: '#d4d7db', metalness: 0.9, roughness: 0.28, flatShading: true })

const beerLabels = ['caramelo', 'recife'].map((kind) => mergeGeometries([
  wrappedPrint('label_' + kind, [0.008, 0.008, 0.984, 0.594], 0.045, 0.116, 0.0423, 0.0423, 0.116),
  wrappedPrint('label_' + kind, [0.078, 0.727, 0.844, 0.247], 0.186, 0.2045, 0.0204, 0.0191, 0.062),
]))

export function BeerBottle({ label = 0, ...props }) {
  return (
    <group {...props}>
      <mesh geometry={bottleGeometry} material={amberGlass} castShadow />
      <mesh geometry={beerLabels[label]} material={paper()} receiveShadow />
      {/* crown cap: 21 crimps around the skirt, flat top */}
      <mesh position={[0, CAP_Y, 0]} material={capMetal} castShadow>
        <cylinderGeometry args={[86 * PX, 90 * PX, 40 * PX, 21]} />
      </mesh>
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

function PlasticTable({ seats = [0, Math.PI / 2, Math.PI], label, ...props }) {
  return (
    <group {...props}>
      <Model name="plasticTable" materials={WOOD_MATERIALS} />
      <group position={[0, 0.735, 0]}>
        {/* a beer bottle, two glasses and a plate of peanuts */}
        <BeerBottle label={label} position={[0.05, 0, 0.05]} rotation={[0, 0.6, 0]} />
        <BeerGlass position={[-0.15, 0, 0.1]} />
        <BeerGlass position={[0.18, 0, -0.12]} halfFull />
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
          <PlasticTable key={i} label={i % 2} {...t} />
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
      <Cyl r={0.017} h={2.45} color="#ffd9a0" position={[0, -0.03, 0.025]} rotation={[0, 0, Math.PI / 2]} mat={{ emissive: '#ffcf8a', emissiveIntensity: 9, userData: { lamp: true } }} />
      <object3D position={[0, -0.03, 0.025]} userData={{ strip: { length: 2.45, power: [5.2, 3.9, 2.2] } }} />
      {[-1.2, 1.2].map((x) => (
        <Cyl key={x} r={0.02} h={0.03} color="#2b2622" position={[x, -0.03, 0.025]} rotation={[0, 0, Math.PI / 2]} />
      ))}
    </Morph>
  )
}
