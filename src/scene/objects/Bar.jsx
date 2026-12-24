import React, { useMemo } from 'react'
import * as THREE from 'three'
import { Model } from '../Model'
import { SauceBottle, Tumbler } from './Glassware'
import { surfaceMaps } from '../render/surfaces'
import { ShelfRadio } from './Radio'
import { Backlight } from './AccentLights'
import { Box, Ball, Cyl, Morph, PhaseLight } from '../primitives'
import { LAYOUT } from '../layout'
import { Wood } from '../Wood'

const GLASS = { transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false }
const BOTTLES = ['#5a2e0e', '#2e5a1e', '#6b3a10', '#c9b27a', '#3b1f0b', '#7a1c1c', '#d8c8a0']

export function Bottle({ color = '#5a2e0e', h = 0.26, r = 0.032, ...props }) {
  return (
    <group {...props}>
      <Cyl r={r} h={h * 0.62} color={color} position={[0, h * 0.31, 0]} mat={{ roughness: 0.15, metalness: 0.1 }} />
      <Cyl r={r * 0.4} rTop={r * 0.35} h={h * 0.3} color={color} position={[0, h * 0.77, 0]} mat={{ roughness: 0.15 }} />
      <Cyl r={r * 0.42} h={h * 0.04} color="#c9a227" position={[0, h * 0.94, 0]} />
      <Cyl r={r * 1.01} h={h * 0.2} color="#efe3cc" position={[0, h * 0.32, 0]} />
    </group>
  )
}

// Glass display case of salgados (coxinhas and pastéis) on the counter, lit inside.
function SnackCase(props) {
  return (
    <group {...props}>
      <Model name="snackCase" fallback={<SnackCaseFallback />} />
      <Box size={[0.87, 0.012, 0.026]} position={[0, 0.345, 0.16]} shadows={false}>
        <meshBasicMaterial color={[5, 2.25, 0.54]} userData={{ lamp: true }} />
      </Box>
      <PhaseLight slot={0} phase="night" position={[0, 0.31, 0.11]} color="#ffac45" intensity={0.73} distance={1.55} />
    </group>
  )
}

// Procedural stand-in while the model loads.
function SnackCaseFallback(props) {
  return (
    <group {...props}>
      <Box size={[0.95, 0.03, 0.42]} position={[0, 0.015, 0]} color="#bdbdbd" mat={{ metalness: 0.7, roughness: 0.3 }} />
      <Box size={[0.95, 0.34, 0.42]} position={[0, 0.2, 0]} shadows={false}>
        <meshStandardMaterial color="#dff3ff" {...GLASS} />
      </Box>
      <Box size={[0.95, 0.03, 0.42]} position={[0, 0.385, 0]} color="#bdbdbd" mat={{ metalness: 0.7, roughness: 0.3 }} />
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[-0.36 + i * 0.12, 0.08, 0.05 * (i % 2 ? 1 : -1)]} rotation={[0, 0, 0]} castShadow>
          <coneGeometry args={[0.04, 0.09, 12]} />
          <meshStandardMaterial color="#d98a2b" roughness={0.8} />
        </mesh>
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <Box key={i} size={[0.16, 0.025, 0.09]} position={[-0.3 + i * 0.2, 0.2, -0.08]} rotation={[0, 0.2 * (i - 1.5), 0]} color="#e8b45a" />
      ))}
    </group>
  )
}

function Jar({ fill, ...props }) {
  return (
    <group {...props}>
      <Cyl r={0.08} h={0.24} color="#e8f6ff" position={[0, 0.12, 0]} mat={GLASS} />
      <Cyl r={0.083} h={0.04} color="#c9a227" position={[0, 0.26, 0]} />
      {Array.from({ length: 9 }, (_, i) => (
        <Ball key={i} r={0.025} color={fill} position={[Math.cos(i * 2.1) * 0.04, 0.03 + Math.floor(i / 3) * 0.045, Math.sin(i * 2.1) * 0.04]} />
      ))}
    </group>
  )
}

// Bar counter: dark planks, a thick worn wooden top and a brass foot rail.
const COUNTER = {
  granite_polished: { visible: false }, // the old top, under the boards of bar_top.glb
  dark_wood: { visible: false }, // and its thin slats, behind the wide planks
  chrome: { color: new THREE.Color('#b08a4a'), roughness: 0.34 },
}
const board = (color, roughness, relief = 1.8) => ({
  get map() { return surfaceMaps('desk', [0.6, 1.1]).map },
  get normalMap() { return surfaceMaps('desk', [0.6, 1.1]).relief },
  color: new THREE.Color(...color), roughness, normalScale: new THREE.Vector2(relief, relief), defines: { OFFICE_RELIEF: '' },
})
// the desk's oak stained dark brown and worn; the blue takes out its own orange
const BOARDS = { bar_top: board([0.15, 0.125, 0.17], 0.74), bar_front: board([0.46, 0.72, 1.15], 1, 1) }

// the sink's swan-neck tap
const tap = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.2, 0], [0, 0.27, 0.02], [0, 0.305, 0.075], [0, 0.29, 0.135], [0, 0.25, 0.15]].map((p) => new THREE.Vector3(...p))), 24, 0.0095, 12)

export function BarCounter() {
  return (
    <Morph phase="night" delay={0.04} {...LAYOUT.bar}>
      <Model
        name="barCounter"
        materials={COUNTER}
        fallback={
          <>
            <Box radius={0.02} size={[3.0, 0.98, 0.64]} position={[0, 0.49, 0]} color="#5a3a26" />
            <Box radius={0.025} size={[3.12, 0.06, 0.76]} position={[0, 1.01, 0.02]} color="#8c8378" mat={{ roughness: 0.3 }} />
          </>
        }
      />
      <Model name="barTop" materials={BOARDS} />
      <group position={[0, 1.04, 0]}>
        <SnackCase position={[-0.92, 0, 0]} />
        {/* conservas: ovos de codorna and pepino with pimenta, in brine (Blender) */}
        <Model
          name="jars"
          position={[0.72, 0, -0.02]}
          fallback={
            <>
              <Jar fill="#f4f1de" position={[0.1, 0, 0.05]} />
              <Jar fill="#5f8a3a" position={[0.36, 0, -0.05]} />
            </>
          }
        />
        {/* what the photo shows waiting on the wood */}
        <SauceBottle position={[-0.3, 0, 0.02]} rotation={[0, 0.25, 0]} />
        <Tumbler position={[-0.13, 0, 0.12]} />
        <Tumbler position={[0.0, 0, 0.06]} />
        <Tumbler position={[0.075, 0, 0.14]} />
        <Model name="steel" position={[0.42, 0, 0.05]} rotation={[0, -0.12, 0]} />
        {/* napkin box, glass jar and the sink tap near the corner */}
        <Wood tone="oak" size={[0.3, 0.02, 0.2]} position={[-1.64, 0.011, 0.1]} rotation={[0, 0.12, 0]} />
        <Box radius={0.008} size={[0.2, 0.13, 0.12]} position={[-1.92, 0.067, 0.05]} color="#c9c7c2" mat={{ metalness: 1, roughness: 0.32 }} />
        <Box radius={0.003} size={[0.15, 0.09, 0.012]} position={[-1.92, 0.07, 0.108]} color="#f2eee4" mat={{ roughness: 0.95 }} />
        <mesh position={[-2.1, 0, -0.2]} geometry={tap} castShadow receiveShadow>
          <meshStandardMaterial color="#d2d0cb" metalness={1} roughness={0.2} />
        </mesh>
      </group>
    </Morph>
  )
}

// Shelves of cachaça and whisky bottles plus an old radio.
export function BottleShelf() {
  return (
    <>
      <Morph phase="night" delay={0.12} {...LAYOUT.bottleShelf}>
        <Backlight fixture="bottles" />
        <Model name="bottleShelf" fallback={<BottleShelfFallback />} />
        {/* the potted plant at the end of the top shelf, as in the photo */}
        <Model name="plantWide" position={[0.56, 2.57, 0]} scale={0.45} />
        <ShelfRadio />
      </Morph>
      <Morph phase="night" delay={0.14} {...LAYOUT.bottleShelf2}>
        <Backlight fixture="bottles" />
        <Model name="bottleShelf" />
      </Morph>
    </>
  )
}

function BottleShelfFallback() {
  const rows = useMemo(
    () =>
      [1.55, 2.05, 2.55].map((y, j) =>
        Array.from({ length: 9 }, (_, i) => ({
          y,
          x: -0.5 + i * 0.125,
          color: BOTTLES[(i * 3 + j * 5) % BOTTLES.length],
          h: 0.24 + ((i + j) % 3) * 0.04,
        })),
      ),
    [],
  )
  return (
    <>
      {rows.map((row, j) => (
        <group key={j}>
          <Box size={[1.2, 0.04, 0.3]} position={[0, row[0].y, 0]} color="#5a3a26" />
          <Box size={[0.03, 0.12, 0.25]} position={[-0.45, row[0].y - 0.08, -0.02]} color="#2b2b2b" />
          <Box size={[0.03, 0.12, 0.25]} position={[0.45, row[0].y - 0.08, -0.02]} color="#2b2b2b" />
          {row.map((b, i) => (j === 2 && i < 3 ? null : <Bottle key={i} color={b.color} h={b.h} position={[b.x, b.y + 0.02, 0]} />))}
        </group>
      ))}
      {/* radio */}
      <group position={[-0.32, 2.57, 0.02]}>
        <Box radius={0.02} size={[0.36, 0.2, 0.14]} position={[0, 0.1, 0]} color="#8a6a48" />
        <Box size={[0.16, 0.14, 0.005]} position={[-0.07, 0.1, 0.072]} color="#3a2a1d" />
        <Cyl r={0.025} h={0.02} color="#d8c8a0" position={[0.11, 0.12, 0.075]} rotation={[Math.PI / 2, 0, 0]} />
        <Cyl r={0.004} h={0.3} color="#999" position={[0.12, 0.33, 0]} rotation={[0, 0, -0.4]} />
      </group>
    </>
  )
}
