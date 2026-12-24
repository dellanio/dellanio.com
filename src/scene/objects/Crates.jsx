import React, { Suspense, useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { DRACO, MODELS } from '../Model'
import { Merge, Morph } from '../primitives'
import { LAYOUT } from '../layout'
import { Instances } from './Instances'
import { stock, stockCap, stockGlass } from './bottles'
import { flatPrint, ink } from './prints'

// Stacked beer crates by the cooler after the photo: framed panels, hand holes
// with the necks showing through, worn logos.
const plastic = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.5 })
const RED = plastic('#8f1712'), BLUE = plastic('#123c86'), YELLOW = plastic('#d29a10')
const STACK = [
  ...[0, 1, 2].map((i) => ({ material: RED, logo: 'crate_brahma', at: [-0.25, i * 0.318, 0], turn: (i - 1) * 0.03 })),
  { material: BLUE, logo: 'crate_antarctica', at: [0.25, 0, 0], turn: 0 },
  { material: BLUE, logo: 'crate_antarctica', at: [0.25, 0.318, 0], turn: 0.04 },
  { material: YELLOW, logo: 'crate_skol', at: [0.25, 0.636, 0.015], turn: -0.05 },
]
const FLOOR = [{ material: YELLOW, logo: 'crate_dell', at: [0, 0, 0], turn: 0, low: true }]

const decals = {}
const decal = (name, w) => (decals[name + w] ??= flatPrint(name, w, w * 0.625))

function CrateMeshes({ crates }) {
  const { nodes } = useGLTF(MODELS.crate, DRACO)
  return (
    <Merge>
      {crates.map(({ material, logo, at, turn, low }, i) => {
        const [x, z, y, w] = low ? [0.2455, 0.1855, 0.088, 0.17] : [0.2255, 0.1755, 0.127, 0.27]
        return (
          <group key={i} position={at} rotation={[0, turn, 0]}>
            <mesh geometry={(low ? nodes.crate_low : nodes.crate).geometry} material={material} castShadow receiveShadow />
            <mesh geometry={decal(logo, w)} material={ink()} position={[0, y, z]} />
            <mesh geometry={decal(logo, w * 0.72)} material={ink()} position={[-x, y, 0]} rotation={[0, -Math.PI / 2, 0]} />
          </group>
        )
      })}
    </Merge>
  )
}

// Every bottle of the open crates; in those below, only the ones by the hand holes.
function useNecks(crates) {
  return useMemo(() => {
    const bottles = [], caps = []
    crates.forEach(({ at, turn, low }, k) => {
      const open = low || !crates.some((o) => o.at[0] === at[0] && o.at[1] > at[1])
      const [px, pz] = low ? [0.0775, 0.0865] : [0.0705, 0.081]
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
        const n = k * 24 + i * 4 + j
        if (!open && !((j === 3 && (i === 2 || i === 3)) || (i === 0 && (j === 1 || j === 2)))) continue
        if (open && n % 11 === 7) continue // somebody was thirsty
        const x = (i - 2.5) * px, z = (j - 1.5) * pz
        const place = [at[0] + x * Math.cos(turn) + z * Math.sin(turn), at[1] + 0.012 + (low ? -0.03 : 0), at[2] - x * Math.sin(turn) + z * Math.cos(turn)]
        const tilt = [Math.sin(n * 3.7) * 0.035, Math.cos(n * 5.1) * 0.035]
        bottles.push({ at: place, tilt, scale: 0.98, color: n % 3 ? '#1c0d06' : '#14200d' })
        caps.push({ at: place, tilt, scale: 0.98, color: ['#b8a14a', '#9a2a1e', '#b9bcc0'][(k + (n % 5 === 0 ? 1 : 0)) % 3] })
      }
    })
    return { bottles, caps }
  }, [crates])
}

function Stack({ crates }) {
  const { bottles, caps } = useNecks(crates)
  return (
    <group userData={{ noMerge: true }}>
      <Suspense fallback={null}>
        <CrateMeshes crates={crates} />
      </Suspense>
      <Instances geometry={stock.neck} material={stockGlass()} items={bottles} />
      <Instances geometry={stock.cap} material={stockCap()} items={caps} />
    </group>
  )
}

export function Crates() {
  return (
    <>
      <Morph phase="night" delay={0.1} {...LAYOUT.crates}>
        <Stack crates={STACK} />
      </Morph>
      <Morph phase="night" delay={0.12} {...LAYOUT.floorCrate}>
        <Stack crates={FLOOR} />
      </Morph>
    </>
  )
}
