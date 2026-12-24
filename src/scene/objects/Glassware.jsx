import React, { useMemo } from 'react'
import * as THREE from 'three'
import { seeThrough, solidGlass, wallGlass } from '../render/glass'
import { onPrint, paper } from './prints'

// Clear glass: a thin wall and whatever is solid in it, drawn apart (render/glass.js).
const turned = (points, seg = 48) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg)
const materials = {}
const once = (key, make) => (materials[key] ??= make())
const worn = () => once('worn', () => wallGlass({ tint: '#f1f7f4', fog: 0.05, roughness: 0.06 })) // washed a thousand times
const wall = () => once('wall', () => wallGlass({ tint: '#eaf4f0' }))
const water = () => once('water', () => solidGlass({ tint: '#f2faf9' }))
const foot = () => once('foot', () => solidGlass({ tint: '#e2f1ea', beyond: 0.2 }))

// Straight tumbler, two thirds full of water.
const tall = {
  wall: turned([[0.0328, 0.001], [0.034, 0.004], [0.0365, 0.128], [0.0363, 0.1297], [0.0354, 0.13], [0.0346, 0.1295], [0.0343, 0.128], [0.0337, 0.087]]),
  water: turned([[0, 0.0135], [0.031, 0.0135], [0.0318, 0.018], [0.0334, 0.0845], [0.0337, 0.0866], [0.0322, 0.0856], [0, 0.0854]]),
  foot: turned([[0, 0], [0.031, 0], [0.0328, 0.001], [0.0332, 0.004], [0.0334, 0.0125], [0.03, 0.0132], [0, 0.0132]]),
}
export function WaterGlass(props) {
  return (
    <group {...props} userData={{ noMerge: true }}>
      <mesh geometry={tall.foot} material={foot()} {...seeThrough} />
      <mesh geometry={tall.water} material={water()} {...seeThrough} />
      <mesh geometry={tall.wall} material={wall()} renderOrder={2} />
    </group>
  )
}

// Bar tumblers with a heavy base, empty and upright.
const short = {
  wall: turned([[0.0268, 0.014], [0.0275, 0.018], [0.0345, 0.084], [0.0342, 0.0855], [0.0333, 0.0858], [0.0326, 0.085], [0.0262, 0.022], [0.0225, 0.0185]], 40),
  foot: turned([[0, 0.0012], [0.022, 0.0012], [0.0245, 0], [0.0258, 0.0012], [0.0268, 0.014], [0.0268, 0.0175], [0.0225, 0.0185], [0, 0.0178]], 40),
}
export function Tumbler(props) {
  return (
    <group {...props} userData={{ noMerge: true }}>
      <mesh geometry={short.foot} material={foot()} {...seeThrough} />
      <mesh geometry={short.wall} material={worn()} renderOrder={2} />
    </group>
  )
}

// Pepper sauce: green glass, red cap, yellow label all the way round.
const sauce = turned([[0, 0], [0.0215, 0], [0.0235, 0.002], [0.024, 0.006], [0.024, 0.082], [0.0225, 0.092], [0.0175, 0.103], [0.0125, 0.112], [0.0105, 0.121], [0.0102, 0.136], [0.0118, 0.138], [0.0118, 0.143], [0.0095, 0.145]], 32)
const cap = turned([[0.0126, 0.139], [0.0132, 0.1405], [0.0132, 0.158], [0.0122, 0.1605], [0, 0.161]], 28)
export function SauceBottle(props) {
  const label = useMemo(() => onPrint(new THREE.CylinderGeometry(0.0243, 0.0243, 0.052, 28, 1, true, -1.45, 2.9).translate(0, 0.044, 0), 'sauce'), [])
  return (
    <group {...props}>
      <mesh geometry={sauce} castShadow receiveShadow>
        <meshStandardMaterial color="#2c4a12" roughness={0.07} />
      </mesh>
      <mesh geometry={cap} castShadow>
        <meshStandardMaterial color="#b3160f" roughness={0.36} />
      </mesh>
      <mesh geometry={label} material={paper()} receiveShadow />
    </group>
  )
}

// Cork coaster with a slightly raised rim.
const cork = turned([[0, 0], [0.052, 0], [0.0535, 0.0015], [0.0535, 0.007], [0.052, 0.0082], [0.0495, 0.0082], [0.0485, 0.0066], [0, 0.0066]], 48)
export function Coaster(props) {
  return (
    <mesh geometry={cork} castShadow receiveShadow {...props}>
      <meshStandardMaterial color="#8a5930" roughness={0.88} />
    </mesh>
  )
}
