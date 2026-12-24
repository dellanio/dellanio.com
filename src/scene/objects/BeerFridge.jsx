import React, { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Model } from '../Model'
import { Box, Morph, PhaseLight } from '../primitives'
import { LAYOUT } from '../layout'
import { wallGlass } from '../render/glass'
import { Instances } from './Instances'
import { stock, stockCap, stockGlass, PX } from './bottles'
import { flatPrint, paper, printsMap, wrappedPrint } from './prints'

// Red cooler of long-necks after the photo: four white shelves, a cold LED
// strip down the left of the door, a lit header and louvres at the foot.
const SHELVES = [0.45, 0.835, 1.22, 1.605]
const BEERS = [['recife', '#c9cf3a'], ['frevo', '#c2b43a'], ['caramelo', '#cf9c2e'], ['pingado', '#b9bf46'], ['maria', '#c8cdd2']]
const GLASS = ['#16280f', '#2f1408', '#1b2f12']
const SIZE = 1.05

function useStock() {
  return useMemo(() => {
    const bottles = [], foils = [], labels = []
    SHELVES.forEach((y, shelf) => {
      for (const [z, front] of [[0.128, true], [0.02, false]]) {
        for (let i = 0; i < 6; i++) {
          const n = shelf * 12 + i + (front ? 0 : 6)
          const wobble = Math.sin(n * 12.9898) * 0.5
          const at = [(i - 2.5) * 0.108 + 0.012 + wobble * 0.008, y, z + Math.cos(n * 7.3) * 0.006]
          // each shelf holds two beers, as somebody would stack them
          const [kind, foil] = BEERS[(shelf * 2 + (i > 2 + (shelf % 2) ? 1 : 0) + (n % 7 === 3 ? 1 : 0)) % BEERS.length]
          bottles.push({ at, scale: SIZE, color: GLASS[(shelf + i * 2) % 3] })
          foils.push({ at, scale: SIZE, color: foil })
          if (!front) continue
          const turn = new THREE.Matrix4().makeRotationY(wobble * 0.55).setPosition(...at).multiply(new THREE.Matrix4().makeScale(SIZE, SIZE, SIZE))
          const body = 207 * PX + 0.0004
          labels.push(
            wrappedPrint('label_' + kind, [0.008, 0.008, 0.984, 0.594], 0.045, 0.116, body, body, 0.116).applyMatrix4(turn),
            wrappedPrint('label_' + kind, [0.078, 0.727, 0.844, 0.247], 0.186, 0.2045, 98.5 * PX, 92 * PX, 0.062).applyMatrix4(turn),
          )
        }
      }
    })
    return { bottles, foils, labels: mergeGeometries(labels) }
  }, [])
}

// What the cold does to a door: a breath of fog along the frame, heavier at
// the foot, and a few drops.
let fog
function fogMap() {
  if (fog) return fog
  const w = 256, h = 512
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  let s = 7
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  const edge = (x0, y0, x1, y1, a) => {
    const grad = g.createLinearGradient(x0, y0, x1, y1)
    grad.addColorStop(0, `rgba(255,255,255,${a})`)
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  }
  edge(0, 0, w * 0.1, 0, 0.09)
  edge(w, 0, w * 0.9, 0, 0.09)
  edge(0, h, 0, h * 0.86, 0.2)
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.12})`
    g.beginPath()
    g.arc(rnd() * w, h - rnd() ** 2 * h, 0.5 + rnd() * 1.1, 0, Math.PI * 2)
    g.fill()
  }
  fog = new THREE.CanvasTexture(c)
  return fog
}

let door, header
const doorGlass = () => (door ??= wallGlass({ tint: '#e6f0f2', fog: 1, map: fogMap() }))
const headerPanel = () => (header ??= Object.assign(new THREE.MeshStandardMaterial({
  color: '#3a0806', emissive: '#ffffff', emissiveMap: printsMap(), emissiveIntensity: 0.62, roughness: 0.25,
}), { userData: { lamp: true } }))

const PARTS = {
  cooler_red: { color: new THREE.Color('#a3130f'), roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.16 },
  cooler_white: { color: new THREE.Color('#dfe6ea'), roughness: 0.38, emissive: new THREE.Color('#bcdcf0'), emissiveIntensity: 0.05 },
}

export function BeerFridge() {
  const { bottles, foils, labels } = useStock()
  const sign = useMemo(() => flatPrint('header', 0.71, 0.245), [])
  return (
    <Morph phase="night" delay={0.02} {...LAYOUT.beerFridge}>
      <Model name="cooler" materials={PARTS} fallback={<Box radius={0.02} size={[0.84, 2.4, 0.66]} position={[0, 1.2, 0]} color="#a3130f" />} />
      <mesh geometry={sign} material={headerPanel()} position={[0, 2.225, 0.281]} />
      <Instances geometry={stock.bottle} material={stockGlass()} items={bottles} castShadow={false} />
      <Instances geometry={stock.foil} material={stockCap()} items={foils} castShadow={false} />
      <mesh geometry={labels} material={paper()} receiveShadow />
      {/* the LED strip behind the door's left edge */}
      <Box size={[0.02, 1.54, 0.012]} position={[-0.325, 1.21, 0.262]} shadows={false}>
        <meshBasicMaterial color={[5.2, 7.2, 8.6]} userData={{ lamp: true }} />
      </Box>
      <object3D position={[-0.318, 1.21, 0.255]} rotation={[0, 0, Math.PI / 2]} userData={{ strip: { length: 1.5, power: [0.62, 0.86, 1.04] } }} />
      <PhaseLight slot={1} phase="night" position={[-0.2, 1.21, 0.3]} color="#c4e4ff" intensity={0.5} distance={1.5} decay={1.4} />
      <mesh position={[0, 1.21, 0.322]} material={doorGlass()} renderOrder={3}>
        <planeGeometry args={[0.69, 1.57]} />
      </mesh>
    </Morph>
  )
}
