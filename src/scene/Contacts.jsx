import React, { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { timeState, smooth, shadowState } from './state'

// Look up from just above the 14.5 mm rug. The nearest underside occludes
// most. Mip levels provide narrow foot shadows and wider penumbras in one draw.
const SIZE = 11
const HEIGHT = 0.016

function makeBake(resolution) {
  const r = SIZE / 2
  const camera = new THREE.OrthographicCamera(-r, r, r, -r, 0, 0.72)
  camera.position.set(0, HEIGHT, 0)
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 1, 0)
  const target = new THREE.WebGLRenderTarget(resolution, resolution, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  })
  const depth = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `
      void main() {
        vec4 local = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * local;
      }`,
    fragmentShader: `void main() { gl_FragColor = vec4(vec3(1.0 - gl_FragCoord.z), 1.0); }`,
  })
  const shadow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      heights: { value: target.texture }, strength: { value: 0 },
      lod: { value: Math.log2(resolution / 512) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        // Looking upward reverses the room's horizontal axis.
        vUv = vec2(1.0 - uv.x, uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D heights;
      uniform float strength, lod;
      void main() {
        float foot = textureLod(heights, vUv, lod + 0.6).r;
        float body = textureLod(heights, vUv, lod + 2.1).r;
        float soft = textureLod(heights, vUv, lod + 3.6).r;
        float ao = 0.47 * foot * foot + 0.32 * body + 0.33 * soft;
        gl_FragColor = vec4(0.0, 0.0, 0.0, min(0.88, ao * strength));
      }`,
  })
  return { camera, target, depth, shadow, phase: null }
}

export function Contacts({ low }) {
  const bake = useMemo(() => makeBake(low ? 512 : 1024), [low])
  const plane = useRef()
  useEffect(() => () => {
    bake.target.dispose()
    bake.depth.dispose()
    bake.shadow.dispose()
  }, [bake])
  useFrame(({ gl, scene }) => {
    const { camera, target, depth, shadow } = bake
    const t = timeState.t
    const phase = t === 0 || t === 1 ? t : null
    // A slow external image can keep the global loader active long after the
    // furniture is ready. Re-bake on actual GLB mounts, including late arrivals.
    if (phase !== null && (phase !== bake.phase || bake.revision !== shadowState.revision)) {
      const previous = gl.getRenderTarget()
      const background = scene.background
      const override = scene.overrideMaterial
      const shadows = gl.shadowMap.enabled
      const hidden = []
      // Exclude screen overlays, particles and the shadow receiver itself.
      scene.traverseVisible((o) => {
        if (o === plane.current || o.isSprite || o.isPoints || o.isLine || o.material?.transparent) {
          hidden.push(o)
          o.visible = false
        }
      })
      try {
        gl.shadowMap.enabled = false
        scene.background = new THREE.Color(0)
        scene.overrideMaterial = depth
        gl.setRenderTarget(target)
        gl.render(scene, camera)
        bake.phase = phase
        bake.revision = shadowState.revision
      } finally {
        gl.setRenderTarget(previous)
        gl.shadowMap.enabled = shadows
        scene.background = background
        scene.overrideMaterial = override
        for (const o of hidden) o.visible = true
      }
    }
    const strength = bake.phase === null ? 0 : 1 - smooth(Math.abs(t - bake.phase) * 4)
    shadow.uniforms.strength.value += (strength - shadow.uniforms.strength.value) * 0.25
  })
  return (
    <mesh ref={plane} position={[0, HEIGHT, 0]} rotation-x={-Math.PI / 2} material={bake.shadow} raycast={() => null}>
      <planeGeometry args={[SIZE, SIZE]} />
    </mesh>
  )
}
