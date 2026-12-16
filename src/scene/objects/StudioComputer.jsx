import React from 'react'
import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Box, Cyl } from '../primitives'
import { LAYOUT } from '../layout'
import { cvTexture } from '../textures'
import { canvasMap, reflections } from './sideboardFinish'

// Millimetres in the same frame as the keyboard. Keep the display aligned
// with the original screen plane and the Mac clear of the bird's path.
const scale = LAYOUT.desk.scale.map(s => 0.001 / s)
const brushed = canvasMap(256, 256, g => {
  g.fillStyle = '#f7f8fa'
  g.fillRect(0, 0, 256, 256)
  let seed = 731
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 3200; i++) {
    g.fillStyle = i % 2 ? '#767c850b' : '#ffffff52'
    g.fillRect(random() * 300 - 44, Math.floor(random() * 256), 8 + random() * 49, 1)
  }
})
brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping
const silver = new THREE.MeshStandardMaterial({
  color: '#eff1f4', map: brushed, roughnessMap: brushed, roughness: 0.43, metalness: 0.53,
  envMap: reflections, envMapIntensity: 1.45,
})

function outline(w, h, r, path = new THREE.Shape(), cy = 0) {
  const x = w / 2 - r, y = h / 2 - r
  path.absarc(x, cy + y, r, 0, Math.PI / 2)
  path.absarc(-x, cy + y, r, Math.PI / 2, Math.PI)
  path.absarc(-x, cy - y, r, Math.PI, 1.5 * Math.PI)
  path.absarc(x, cy - y, r, 1.5 * Math.PI, 2 * Math.PI)
  path.closePath()
  return path
}

// A small machined bevel independent of the much larger corner radius.
function plate(shape, thickness, bevel = 1) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 2, curveSegments: 6,
  }).translate(0, 0, bevel - thickness / 2)
  return toCreasedNormals(geometry, Math.PI / 3)
}

const housing = plate(outline(951, 545, 12), 31, 1.6)
const glass = plate(outline(950, 544, 12), 3.5, 0.8)
const foot = plate(outline(232, 206, 13), 11, 1.2).rotateX(-Math.PI / 2)
const blade = outline(232, 462, 10)
blade.holes.push(outline(65, 96, 32, new THREE.Path(), -58))
const support = plate(blade, 12, 1.2).rotateX(0.127)
const bend = new THREE.Shape()
bend.absarc(0, 0, 26, Math.PI, 1.5 * Math.PI)
bend.absarc(0, 0, 15, 1.5 * Math.PI, Math.PI, true)
bend.closePath()
const elbow = new THREE.ExtrudeGeometry(bend, { depth: 232, bevelEnabled: false, curveSegments: 10 })
  .translate(0, 0, -116).rotateY(-Math.PI / 2)
const chassis = plate(outline(233, 233, 32), 104, 1.5).rotateX(-Math.PI / 2)

// Project grain continuously over the top, sides and rolled edges.
for (const geometry of [housing, foot, support, elbow, chassis]) {
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    uv.setXY(i, (x + z) / 220, (y + z * 0.35) / 95)
  }
}

const shadow = canvasMap(128, 128, g => {
  g.filter = 'blur(5px)'
  g.fillStyle = '#211207bb'
  g.beginPath()
  g.roundRect(10, 10, 108, 108, 13)
  g.fill()
})

function Contact({ width, depth, z = 0 }) {
  return (
    <mesh position={[0, 0.45, z]} rotation-x={-Math.PI / 2} raycast={() => null}>
      <planeGeometry args={[width * 1.2, depth * 1.2]} />
      <meshBasicMaterial map={shadow} transparent depthWrite={false} />
    </mesh>
  )
}

function StudioDisplay() {
  return (
    <group name="Studio Display">
      <Contact width={233} depth={210} z={-287} />
      <mesh geometry={foot} material={silver} position={[0, 6, -287]} castShadow receiveShadow />
      <mesh geometry={elbow} material={silver} position={[0, 26.5, -389]} castShadow receiveShadow />
      <mesh geometry={support} material={silver} position={[0, 254, -380]} castShadow receiveShadow />
      <Box size={[216, 64, 31]} radius={5} position={[0, 468, -345]} color="#d9d9d9" mat={{ metalness: 0.55, roughness: 0.33 }} />
      <group position={[0, 516, -300]}>
        <mesh geometry={housing} material={silver} position-z={-19} castShadow receiveShadow />
        <mesh geometry={glass} position-z={-1.75} receiveShadow>
          <meshPhysicalMaterial color="#090a0d" roughness={0.23} clearcoat={0.75} clearcoatRoughness={0.12}
            envMap={reflections} envMapIntensity={0.24} />
        </mesh>
        <mesh position-z={0.5}>
          <planeGeometry args={[914, 508]} />
          <meshPhysicalMaterial color="#07090d" roughness={0.44} clearcoat={0.12} clearcoatRoughness={0.34}
            emissive="#ffffff" emissiveMap={cvTexture()} emissiveIntensity={1.25} />
        </mesh>
        <Cyl r={5.4} h={0.6} position={[0, 263, 0.3]} rotation-x={Math.PI / 2} color="#233047"
          mat={{ metalness: 0.34, roughness: 0.14 }} castShadow={false} />
        <Cyl r={1.4} h={0.5} position={[-1, 264, 0.7]} rotation-x={Math.PI / 2} color="#7284ab" castShadow={false} />
      </group>
    </group>
  )
}

const intake = canvasMap(512, 16, g => {
  g.fillStyle = '#29282b'
  g.fillRect(0, 0, 512, 16)
  g.fillStyle = '#6f6f70'
  for (let i = 0; i < 512; i += 5) g.fillRect(i, 1, 2, 14)
})
intake.wrapS = THREE.RepeatWrapping
intake.repeat.x = 2
const lead = new THREE.CatmullRomCurve3([
  [-425, 36, -415], [-429, 29, -460], [-395, 5, -485],
  [-208, 4, -465], [-61, 4, -443], [0, 16, -416],
].map(p => new THREE.Vector3(...p)))
const usbPort = plate(outline(11.5, 4.9, 2.4), 1, 0.24)
const cardSlot = plate(outline(32, 3.5, 1.7), 1, 0.2)
const recess = new THREE.MeshStandardMaterial({ color: '#0c0d10', roughness: 0.78 })

function MacStudio({ logo }) {
  return (
    <group name="Mac Studio" position={[-405, 0, -303]}>
      <Contact width={213} depth={213} />
      <Cyl r={99} h={11} position-y={5.5} seg={48} mat={{ map: intake, roughness: 0.82 }} />
      <mesh geometry={chassis} material={silver} position-y={63} castShadow receiveShadow />
      <mesh position-y={115.5} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[52, 57.2]} />
        <meshBasicMaterial map={logo} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Twin USB-C sockets, SDXC slot and status light. */}
      {[-53, -33].map(x => (
        <group key={x} position={[x, 34, 118]}>
          <mesh geometry={usbPort} material={recess} />
          <Box size={[7.5, 1, 1]} position-z={0.3} color="#66686a" shadows={false} />
        </group>
      ))}
      <mesh geometry={cardSlot} material={recess} position={[3, 34, 118]} />
      <Cyl r={1.5} h={1} seg={12} position={[68, 34, 118]} rotation-x={Math.PI / 2}
        mat={{ emissive: '#fff8e4', emissiveIntensity: 1.6 }} castShadow={false} />
    </group>
  )
}

export function StudioComputer({ logo }) {
  return (
    <group scale={scale}>
      <StudioDisplay />
      <MacStudio logo={logo} />
      <mesh castShadow receiveShadow>
        <tubeGeometry args={[lead, 32, 3, 6]} />
        <meshStandardMaterial color="#1c1b19" roughness={0.57} />
      </mesh>
    </group>
  )
}
