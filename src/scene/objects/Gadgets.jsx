import React from 'react'
import * as THREE from 'three'
import { Box, Cyl, Hotspot } from '../primitives'
import { tabletTexture } from '../textures'
import { Wood } from '../Wood'
import { level, outline, pebble, plate, rubber, strip, turned } from './sideboardFinish'
import { Contact } from './StudioComputer'

const CAPSULE_COLORS = ['#c0392b', '#2e86c1', '#d4ac0d', '#7d3c98', '#1e8449', '#a04000', '#212f3d', '#b9770e']

// Open wooden box of coffee capsules, lid tipped back.
export function CapsuleBox(props) {
  const w = 0.3
  const d = 0.2
  return (
    <group {...props}>
      <Wood size={[w, 0.012, d]} position={[0, 0.006, 0]} />
      {[
        [[w, 0.07, 0.012], [0, 0.041, d / 2 - 0.006]],
        [[w, 0.07, 0.012], [0, 0.041, -d / 2 + 0.006]],
        [[0.012, 0.07, d], [w / 2 - 0.006, 0.041, 0]],
        [[0.012, 0.07, d], [-w / 2 + 0.006, 0.041, 0]],
      ].map(([size, position], i) => (
        <Wood key={i} size={size} position={position} />
      ))}
      <group position={[0, 0.076, -d / 2]} rotation={[-1.9, 0, 0]}>
        <Wood size={[w, 0.012, d]} position={[0, 0, d / 2]} />
      </group>
      {Array.from({ length: 4 }, (_, j) =>
        Array.from({ length: 6 }, (_, i) => (
          <group key={`${i}-${j}`} position={[-0.11 + i * 0.044, 0.058, -0.066 + j * 0.044]}>
            <Cyl r={0.019} rTop={0.012} h={0.022} seg={16} color={CAPSULE_COLORS[(i * 3 + j * 5) % CAPSULE_COLORS.length]} position={[0, 0.011, 0]} mat={{ metalness: 0.7, roughness: 0.3 }} />
            <Cyl r={0.02} h={0.003} seg={16} color="#c9c9c9" position={[0, 0.001, 0]} mat={{ metalness: 0.8, roughness: 0.3 }} />
          </group>
        )),
      )}
    </group>
  )
}

// Tablet charging on an aluminium stand, open on the contact page. It is the
// contact hotspot. In millimetres, a little larger than life.
const alloy = new THREE.MeshStandardMaterial({ color: '#b4b7bc', metalness: 0.82, roughness: 0.46 / 0.78, normalMap: pebble(128, 40, 0.6), normalScale: new THREE.Vector2(0.03, 0.03) })
alloy.defines.OFFICE_RELIEF = ''
const white = new THREE.MeshStandardMaterial({ color: '#ebeae6', roughness: 0.5 })
const hinge = new THREE.CylinderGeometry(6, 6, 52, 24).rotateZ(Math.PI / 2)
const plug = plate(outline(15, 5.4, 2.4), 9, 0.8).rotateX(Math.PI / 2)
const sleeve = new THREE.CylinderGeometry(2.3, 2.3, 7, 16).rotateZ(Math.PI / 2)
const pad = plate(outline(16, 7, 1.5), 2, 0.5)
const back = plate(outline(280, 215, 17), 6.2, 1.3)
const front = plate(outline(279, 214, 16.4), 1, 0.35)
const display = new THREE.ShapeGeometry(outline(262, 196.5, 7), 8)
{
  const { position, uv } = display.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / 262 + 0.5, position.getY(i) / 196.5 + 0.5)
}
const key = plate(outline(13, 3, 1.4), 1.6, 0.4).rotateX(-Math.PI / 2)
const base = plate(outline(116, 112, 16), 6, 1.2).rotateX(-Math.PI / 2)
const sole = plate(outline(110, 106, 14), 1.2, 0.2).rotateX(-Math.PI / 2)
const rest = plate(outline(112, 92, 10), 3.6, 0.9)
const X = new THREE.Vector3(1, 0, 0)
const bent = (points, width, thickness, segments) =>
  strip(new THREE.CatmullRomCurve3(points.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'catmullrom', 0.4), width, thickness, segments, () => X)
const neck = bent([[3.6, -28], [5, -44], [14, -54], [31, -56], [54, -48], [76, -32], [94, -17]], 44, 5, 48)
const hook = bent([[-84, -7], [-104, -7], [-111.6, -5], [-113, 0], [-112, 5.4], [-107, 7.6], [-101.5, 7.8]], 19, 2.8, 36)
const grommet = turned([[18, 0], [16.5, 2.6], [12, 3.2], [11, 2.4], [10.5, 0.4], [0, 0.4]], 40).rotateX(-Math.PI / 2)
const cable = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  [158, 133, -17], [172, 132, -18], [188, 116, -24], [195, 76, -36], [199, 30, -56], [205, 5, -82], [211, 3.4, -108], [214, 7, -128], [215, 5, -140], [215, -8, -145],
].map((p) => new THREE.Vector3(...p))), 90, 1.75, 8)

export function Tablet(props) {
  return (
    <group {...props}>
      <Hotspot id="contato" label="Contato" marker={[0, 0.42, 0]}>
        <group scale={0.0012}>
          <Contact width={112} depth={108} z={-12} />
          <mesh geometry={sole} material={rubber} position={[0, 0.6, -12]} castShadow receiveShadow />
          <mesh geometry={base} material={alloy} position={[0, 4, -12]} castShadow receiveShadow />
          <mesh geometry={neck} material={alloy} castShadow receiveShadow />
          <mesh geometry={hinge} material={alloy} position={[0, 91, -18]} castShadow receiveShadow />
          <mesh geometry={cable} material={white} castShadow receiveShadow />
          {/* it leaves through the counter */}
          <mesh geometry={grommet} material={rubber} position={[215, 0, -145]} castShadow receiveShadow />
          <group position={[0, 133, -17]} rotation-x={-0.3}>
            <mesh geometry={rest} material={alloy} position={[0, -46, -6.4]} castShadow receiveShadow />
            {[-36, 36].map((x) => (
              <group key={x} position-x={x}>
                <mesh geometry={hook} material={alloy} castShadow receiveShadow />
                <mesh geometry={pad} material={rubber} position={[0, -105, 5]} castShadow receiveShadow />
              </group>
            ))}
            <mesh geometry={back} material={alloy} castShadow receiveShadow />
            <mesh geometry={front} position-z={3.2} receiveShadow>
              <meshPhysicalMaterial color="#060709" normalMap={level} roughness={0.18} clearcoat={1} clearcoatRoughness={0.04} />
            </mesh>
            <mesh geometry={display} position-z={3.78}>
              <meshPhysicalMaterial color="#05070b" normalMap={level} roughness={0.3} specularIntensity={0.16}
                emissive="#ffffff" emissiveMap={tabletTexture()} emissiveIntensity={0.36} />
            </mesh>
            <Cyl r={2} h={0.3} position={[0, 102.7, 3.75]} rotation-x={Math.PI / 2} color="#1d2a40" mat={{ roughness: 0.15 }} castShadow={false} />
            <Cyl r={0.8} h={0.3} position={[-7, 102.7, 3.75]} rotation-x={Math.PI / 2} color="#1d2a40" mat={{ roughness: 0.15 }} castShadow={false} />
            {[-116, -99].map((x) => <mesh key={x} geometry={key} material={alloy} position={[x, 109.2, 0]} castShadow receiveShadow />)}
            <mesh geometry={plug} material={white} position={[148, 0, 0]} castShadow receiveShadow />
            <mesh geometry={sleeve} material={white} position={[157, 0, 0]} castShadow receiveShadow />
          </group>
        </group>
      </Hotspot>
    </group>
  )
}
