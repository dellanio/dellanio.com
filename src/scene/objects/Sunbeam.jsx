import React, { useContext, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Morph, QualityContext } from '../primitives'
import { WINDOW } from '../Room'
import { SUN_SPOT } from '../Lighting'

// Soft volumetric look: brightest where the shaft is seen face-on, fading to
// nothing at its silhouette (so no hard edges give the geometry away), along
// its length, and broken into faint dusty streaks.
const beamShader = {
  uniforms: { color: { value: new THREE.Color('#fff3da') }, opacity: { value: 0.09 }, time: { value: 0 } },
  vertexShader: /* glsl */ `
    precision highp float;
    varying vec3 vNormal;
    varying vec3 vView;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec4 world = modelMatrix * vec4(position, 1.0);
      vec3 wn = mat3(modelMatrix) * normal;
      vNormal = length(wn) > 1e-5 ? normalize(wn) : vec3(0.0, 1.0, 0.0);
      vec3 vw = cameraPosition - world.xyz;
      vView = length(vw) > 1e-5 ? normalize(vw) : vec3(0.0, 0.0, 1.0);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform vec3 color;
    uniform float opacity;
    uniform float time;
    varying vec3 vNormal;
    varying vec3 vView;
    varying vec2 vUv;
    void main() {
      vec3 n = length(vNormal) > 1e-5 ? normalize(vNormal) : vec3(0.0, 1.0, 0.0);
      vec3 v = length(vView) > 1e-5 ? normalize(vView) : vec3(0.0, 0.0, 1.0);
      // Avoid pow(0.0, 2.2) -> log2(0) -> NaN on mobile GPUs along grazing silhouettes.
      float ndotv = clamp(abs(dot(n, v)), 0.0, 1.0);
      float facing = ndotv * ndotv * sqrt(ndotv);
      float along = smoothstep(0.0, 0.25, vUv.y) * (0.35 + 0.65 * vUv.y);
      float streaks = 0.65 + 0.35 * sin(vUv.x * 61.0 + sin(vUv.x * 13.0) * 2.0 + time * 0.15);
      vec3 col = clamp(color * opacity * facing * along * streaks, 0.0, 1.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
}

const dustShader = {
  uniforms: {
    color: { value: new THREE.Color('#fff1cf') },
    opacity: { value: 0.6 },
    time: { value: 0 },
    pixelRatio: { value: 1 },
    speed: { value: 0.25 },
    size: { value: 2.2 },
  },
  vertexShader: /* glsl */ `
    precision highp float;
    uniform float time;
    uniform float pixelRatio;
    uniform float speed;
    uniform float size;
    attribute float aPhase;
    attribute float aScale;
    attribute vec3 aNoise;
    varying float vAlpha;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      world.y += sin(time * speed + aPhase + position.x * aNoise.x * 4.0) * 0.14;
      world.z += cos(time * speed + aPhase + position.y * aNoise.y * 4.0) * 0.14;
      world.x += cos(time * speed + aPhase + position.z * aNoise.z * 4.0) * 0.14;
      vec4 viewPos = viewMatrix * world;
      float dist = max(0.25, -viewPos.z);
      gl_Position = projectionMatrix * viewPos;
      gl_PointSize = clamp(size * aScale * 18.0 * pixelRatio / dist, 1.0, 48.0);
      vAlpha = 0.55 + 0.45 * sin(time * speed * 1.4 + aPhase);
    }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform vec3 color;
    uniform float opacity;
    varying float vAlpha;
    void main() {
      // Bounded radial falloff: avoids 1/distance singularity that injects Inf/NaN into RGBA16F bloom.
      float d = length(gl_PointCoord - vec2(0.5));
      if (d >= 0.5) discard;
      float soft = 1.0 - smoothstep(0.0, 0.5, d);
      float a = clamp(soft * soft * opacity * vAlpha, 0.0, 1.0);
      gl_FragColor = vec4(clamp(color * a, 0.0, 1.0), 1.0);
    }`,
}

// Floating dust motes inside the sunbeam with strictly bounded shader output.
export function DustMotes({ position, count = 70, scale = [2.2, 2.2, 3.2], size = 2.2, speed = 0.25, opacity = 0.6, color = '#fff1cf', noise = 0.6 }) {
  const dpr = useThree((s) => s.viewport.dpr)
  const [sx, sy, sz] = scale
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const phases = new Float32Array(count)
    const scales = new Float32Array(count)
    const noises = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * sx
      positions[i * 3 + 1] = (Math.random() - 0.5) * sy
      positions[i * 3 + 2] = (Math.random() - 0.5) * sz
      phases[i] = Math.random() * Math.PI * 2
      scales[i] = 0.6 + Math.random() * 0.7
      noises[i * 3] = (0.4 + Math.random() * 0.6) * noise
      noises[i * 3 + 1] = (0.4 + Math.random() * 0.6) * noise
      noises[i * 3 + 2] = (0.4 + Math.random() * 0.6) * noise
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1))
    geo.setAttribute('aNoise', new THREE.BufferAttribute(noises, 3))
    return geo
  }, [count, sx, sy, sz, noise])

  const material = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      ...dustShader,
      uniforms: THREE.UniformsUtils.clone(dustShader.uniforms),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    mat.uniforms.color.value.set(color)
    mat.uniforms.opacity.value = opacity
    mat.uniforms.speed.value = speed
    mat.uniforms.size.value = size
    return mat
  }, [color, opacity, speed, size])

  useEffect(() => {
    material.uniforms.pixelRatio.value = dpr
  }, [material, dpr])

  useEffect(() => () => {
    geometry.dispose()
    material.dispose()
  }, [geometry, material])

  useFrame((state) => {
    material.uniforms.time.value = state.clock.elapsedTime
  })

  return <points geometry={geometry} material={material} position={position} renderOrder={3} userData={{ noMerge: true }} />
}

// Visible morning light shaft from the window to the floor, with floating dust.
export function Sunbeam() {
  const { geometry, position, quaternion, mid } = useMemo(() => {
    const from = new THREE.Vector3((WINDOW.x0 + WINDOW.x1) / 2, (WINDOW.y0 + WINDOW.y1) / 2, -4.45)
    const to = new THREE.Vector3(SUN_SPOT[0], 0.02, SUN_SPOT[2])
    const dir = to.clone().sub(from)
    const len = dir.length()
    // round, many-sided tube squashed to the window's proportions: no corners to catch the eye
    const geo = new THREE.CylinderGeometry(0.85, 1.25, len, 48, 1, true)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize())
    return {
      geometry: geo,
      position: from.clone().add(to).multiplyScalar(0.5),
      quaternion: q,
      mid: from.clone().lerp(to, 0.45),
    }
  }, [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        ...beamShader,
        uniforms: THREE.UniformsUtils.clone(beamShader.uniforms),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [],
  )
  useEffect(() => () => {
    geometry.dispose()
    material.dispose()
  }, [geometry, material])
  useFrame((state) => (material.uniforms.time.value = state.clock.elapsedTime))
  const low = useContext(QualityContext)

  return (
    <Morph phase="day" delay={0.0}>
      {/* the other tiers light the air itself (render/pipeline.js) */}
      {low && <mesh geometry={geometry} material={material} position={position} quaternion={quaternion} scale={[1, 1, 0.5]} renderOrder={2} userData={{ noMerge: true }} />}
      <DustMotes position={mid} count={low ? 30 : 70} scale={[2.2, 2.2, 3.2]} size={2.2} speed={0.25} opacity={0.6} color="#fff8ea" noise={0.6} />
    </Morph>
  )
}
