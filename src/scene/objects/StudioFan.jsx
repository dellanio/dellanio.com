import React, { useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LAYOUT } from '../layout'
import { Morph } from '../primitives'
import { timeState, lerp } from '../state'
import { reflections } from './sideboardFinish'

// 78 cm cage, including the rolled rim. The spindle points along local Z.
const iron = new THREE.MeshStandardMaterial({
  color: '#403e39', metalness: 0.57, roughness: 0.52, envMap: reflections, envMapIntensity: 1.3,
})
const brass = new THREE.MeshStandardMaterial({
  color: '#e0af64', metalness: 0.76, roughness: 0.34, envMap: reflections, envMapIntensity: 1.6,
})
const axial = (r, h, z) => new THREE.CylinderGeometry(r, r, h, 28).rotateX(Math.PI / 2).translate(0, 0, z)
const ring = (r, gauge, z) => new THREE.TorusGeometry(r, gauge, 4, 56).translate(0, 0, z)
const repeat = (n, build) => Array.from({ length: n }, (_, i) => build(i).rotateZ(i * Math.PI * 2 / n))
const bracket = mergeGeometries([
  axial(0.086, 0.034, 0.018).translate(0, -0.391, 0),
  new THREE.BoxGeometry(0.057, 0.065, 0.19).translate(0, -0.381, 0.122),
  new THREE.BoxGeometry(0.052, 0.38, 0.061).translate(0, -0.19, 0.189),
])
const guard = mergeGeometries([
  axial(0.106, 0.19, -0.155), axial(0.077, 0.02, -0.25), axial(0.071, 0.032, 0.125),
  ring(0.383, 0.007, 0.04), ring(0.383, 0.007, -0.04),
  ...Array.from({ length: 9 }, (_, i) => ring(0.098 + i * 0.032, 0.0021, 0.133 - i * i * 0.00084)),
  ...repeat(24, i => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    [0.063, 0, 0.132], [0.28, 0, 0.11], [0.38, 0, 0.051], [0.38, 0, -0.05], [0.1, 0, -0.104],
  ].map(p => new THREE.Vector3(...p))), 12, i % 3 ? 0.0022 : 0.0038, 4)),
])
const trim = mergeGeometries([
  ring(0.068, 0.005, 0.142), ring(0.106, 0.006, -0.18), axial(0.024, 0.006, 0.144),
  ...repeat(6, () => new THREE.BoxGeometry(0.018, 0.022, 0.096).translate(0.382, 0, 0)),
])
const blade = new THREE.Shape()
blade.moveTo(0, -0.02)
blade.bezierCurveTo(0.14, -0.035, 0.29, -0.19, 0.33, -0.083)
blade.bezierCurveTo(0.395, 0.124, 0.21, 0.147, 0, 0.026)
const rotor = mergeGeometries(repeat(3, () => new THREE.ShapeGeometry(blade, 12).rotateX(0.36)))

export function StudioFan() {
  const blades = useRef()
  const head = useRef()
  useFrame(({ clock }, delta) => {
    if (timeState.t > 0.4) return
    blades.current.rotation.z += delta * lerp(0.3, 5.6, timeState.t)
    head.current.rotation.y = 0.18 + Math.sin(clock.elapsedTime * 0.5) * timeState.t * 0.5
  })
  return (
    <Morph phase="day" delay={0.04} {...LAYOUT.dayFan}>
      <mesh geometry={bracket} material={iron} castShadow receiveShadow />
      <group ref={head} position={[0, 0, 0.19]} rotation-x={0.14} userData={{ noMerge: true }}>
        <group position-z={0.156}>
          <mesh geometry={guard} material={iron} castShadow receiveShadow />
          <mesh geometry={trim} material={brass} receiveShadow />
          <mesh ref={blades} geometry={rotor} castShadow receiveShadow>
            <meshStandardMaterial color="#494844" side={THREE.DoubleSide} roughness={0.48} metalness={0.42} />
          </mesh>
        </group>
      </group>
    </Morph>
  )
}
