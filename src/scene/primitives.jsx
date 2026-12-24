import React, { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useFrame } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import { timeState, smooth } from './state'
import { useLang } from '../i18n'
import { HOTSPOT_LABELS } from '../content'
import { Icon } from '../Icon'

// radius > 0 gives softly rounded edges (furniture); plain boxes stay cheap.
export function Box({ size = [1, 1, 1], color = '#ffffff', mat, shadows = true, radius = 0, children, ...props }) {
  const material = children ?? <meshStandardMaterial color={color} roughness={0.8} {...mat} />
  if (radius > 0)
    return (
      <RoundedBox args={size} radius={Math.min(radius, ...size.map((v) => v / 2 - 0.0001))} smoothness={3} castShadow={shadows} receiveShadow {...props}>
        {material}
      </RoundedBox>
    )
  return (
    <mesh castShadow={shadows} receiveShadow {...props}>
      <boxGeometry args={size} />
      {material}
    </mesh>
  )
}

export function Cyl({ r = 0.1, rTop, h = 1, seg = 24, color = '#ffffff', mat, ...props }) {
  return (
    <mesh castShadow receiveShadow {...props}>
      <cylinderGeometry args={[rTop ?? r, r, h, seg]} />
      <meshStandardMaterial color={color} roughness={0.7} {...mat} />
    </mesh>
  )
}

export function Ball({ r = 0.1, color = '#ffffff', mat, ...props }) {
  return (
    <mesh castShadow receiveShadow {...props}>
      <sphereGeometry args={[r, 24, 16]} />
      <meshStandardMaterial color={color} roughness={0.5} {...mat} />
    </mesh>
  )
}

// Flat textured panel (screens, posters, signs). Unlit so it reads like a display.
export function Panel({ size, map, lit = false, ...props }) {
  return (
    <mesh {...props}>
      <planeGeometry args={size} />
      {lit ? (
        <meshBasicMaterial map={map} toneMapped={false} />
      ) : (
        <meshStandardMaterial map={map} roughness={0.9} />
      )}
    </mesh>
  )
}

// Office lights fade out before bar lights turn on, so they can share slots.
// Keeping four lights mounted prevents recompiling every PBR shader on toggle.
const LightSlots = createContext(null)
export function PracticalLights({ children }) {
  const [lights] = useState(() => Array.from({ length: 4 }, () => new THREE.PointLight(0xffffff, 0)))
  useFrame(() => { for (const light of lights) light.intensity = 0 }, -1)
  return (
    <LightSlots.Provider value={lights}>
      {lights.map(light => <primitive key={light.uuid} object={light} />)}
      {children}
    </LightSlots.Provider>
  )
}

export function PhaseLight({ phase, slot, position, intensity, color, distance, decay = 2 }) {
  const anchor = useRef()
  const light = useContext(LightSlots)[slot]
  useFrame(() => {
    const t = timeState.t
    const k = phase === 'day' ? 1 - Math.min(1, t * 2) : Math.max(0, t * 2 - 1)
    if (k === 0) return
    anchor.current.getWorldPosition(light.position)
    light.color.set(color)
    light.distance = distance
    light.decay = decay
    light.intensity = intensity * k
  })
  return <object3D ref={anchor} position={position} />
}

// Grows/shrinks its children with the day/night transition.
// Day objects leave during the first half, night objects arrive in the second.
export function Morph({ phase, delay = 0, scale = 1, children, ...props }) {
  const ref = useRef()
  const base = Array.isArray(scale) ? scale : [scale, scale, scale]
  useFrame(() => {
    const p = timeState.t
    const s = Math.max(phase === 'day' ? 1 - smooth((p - delay) / 0.35) : smooth((p - 0.5 - delay) / 0.35), 0.0001)
    ref.current.scale.set(base[0] * s, base[1] * s, base[2] * s)
    ref.current.visible = s > 0.002 || !!ref.current.userData.preview
  })
  return (
    // noMerge: an enclosing <Merge> must not bake this group, it scales on its own
    <group ref={ref} userData={{ noMerge: true, morph: true }} {...props}>
      <Merge>{children}</Merge>
    </group>
  )
}

function materialKey(m) {
  return [
    m.type,
    m.color?.getHexString(),
    m.emissive?.getHexString(),
    m.emissiveIntensity,
    m.roughness,
    m.metalness,
    m.map?.uuid,
    m.alphaMap?.uuid,
    m.bumpMap?.uuid,
    m.normalMap?.uuid,
    m.roughnessMap?.uuid,
    m.clearcoat,
    m.clearcoatRoughness,
    m.transparent,
    m.opacity,
    m.toneMapped,
    m.side,
    m.depthWrite,
    m.flatShading,
    m.blending,
    JSON.stringify(m.defines),
  ].join('|')
}

const ATTRS = ['position', 'normal', 'uv']

function normalized(geometry, matrix, attrs) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
  for (const name of Object.keys(g.attributes)) if (!attrs.includes(name)) g.deleteAttribute(name)
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
  if (!g.attributes.normal) g.computeVertexNormals()
  g.morphAttributes = {}
  g.clearGroups()
  return g.applyMatrix4(matrix)
}

// Draw-call reducer: after mount, meshes under this group that share a material
// are baked into one mesh per material. The originals stay (hidden) so R3F's
// pointer events keep working on them. Anything animated must sit under an
// object with userData.noMerge.
export function Merge({ children }) {
  const root = useRef()
  useLayoutEffect(() => {
    const g = root.current
    g.updateWorldMatrix(true, true)
    const toLocal = g.matrixWorld.clone().invert()
    const skip = new Set()
    g.traverse((o) => o.userData.noMerge && o.traverse((c) => skip.add(c)))
    const buckets = new Map()
    g.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || skip.has(o) || Array.isArray(o.material) || !o.visible) return
      const key = `${materialKey(o.material)}|${o.castShadow}|${o.receiveShadow}`
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key).push(o)
    })
    const merged = []
    const hidden = []
    for (const meshes of buckets.values()) {
      if (meshes.length < 2) continue
      const attrs = meshes.every((m) => m.geometry.attributes.uv1) ? [...ATTRS, 'uv1'] : ATTRS
      const geometry = mergeGeometries(meshes.map((m) => normalized(m.geometry, toLocal.clone().multiply(m.matrixWorld), attrs)))
      if (!geometry) continue
      const mesh = new THREE.Mesh(geometry, meshes[0].material)
      mesh.castShadow = meshes[0].castShadow
      mesh.receiveShadow = meshes[0].receiveShadow
      mesh.raycast = () => {} // picking stays on the hidden originals
      g.add(mesh)
      merged.push(mesh)
      for (const m of meshes) {
        m.visible = false
        hidden.push(m)
      }
    }
    return () => {
      for (const m of merged) {
        g.remove(m)
        m.geometry.dispose()
      }
      for (const m of hidden) m.visible = true
    }
  }, [])
  return <group ref={root}>{children}</group>
}

export const SelectContext = createContext({ select: () => {} })

// true on phones / weak GPUs: fewer particles, smaller shadow maps, no AO.
export const QualityContext = createContext(false)

// The gem over everything that can be opened: a slim crystal cut in six, lit by
// the shader itself so that it reads the same in both rooms, in a soft halo.
const GEM = 0.165 // height of the crystal below, in metres
let gem
function gemParts() {
  if (gem) return gem
  const points = []
  const at = (i, y) => [0.049 * Math.cos(i * Math.PI / 3), y, 0.049 * Math.sin(i * Math.PI / 3)]
  for (let i = 0; i < 6; i++) {
    const a = at(i, 0.012), b = at(i + 1, 0.012), c = at(i, 0.004), d = at(i + 1, 0.004)
    points.push(...b, ...a, 0, 0.075, 0, ...a, ...b, ...c, ...b, ...d, ...c, ...c, ...d, 0, -0.09, 0)
  }
  const crystal = new THREE.BufferGeometry()
  crystal.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  crystal.computeVertexNormals()
  gem = { crystal, halo: new THREE.PlaneGeometry(0.36, 0.36) }
  return gem
}
const gemMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { gain: { value: 1 }, opacity: { value: 0 } },
  vertexShader: `
    varying vec3 vNormal2, vEye;
    varying float vHeight;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vNormal2 = normalMatrix * normal;
      vEye = -p.xyz;
      vHeight = position.y / 0.09;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform float gain, opacity;
    varying vec3 vNormal2, vEye;
    varying float vHeight;
    void main() {
      vec3 n = normalize(vNormal2), v = normalize(vEye), l = normalize(vec3(-0.45, 0.75, 0.5));
      float lit = 0.5 + 0.5 * dot(n, l), rim = pow(1.0 - abs(dot(n, v)), 3.0);
      vec3 colour = mix(vec3(0.012, 0.07, 0.42), vec3(0.03, 0.34, 1.0), smoothstep(0.15, 0.7, lit));
      colour = mix(colour, vec3(0.30, 0.78, 1.0), smoothstep(0.6, 1.0, lit) * 0.85);
      colour += vec3(0.05, 0.28, 0.75) * smoothstep(-0.1, -1.0, vHeight) * 0.5; // light gathered at the tip
      colour += vec3(0.35, 0.75, 1.0) * rim * 0.7 + pow(max(dot(reflect(-v, n), l), 0.0), 30.0) * 1.6;
      gl_FragColor = vec4(colour * gain, opacity);
    }`,
})
const haloMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { gain: { value: 1 }, opacity: { value: 0 } },
  vertexShader: `
    varying vec2 vAt;
    void main() {
      vAt = uv * 2.0 - 1.0;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform float gain, opacity;
    varying vec2 vAt;
    void main() {
      float d = length(vAt * vec2(1.25, 1.0));
      gl_FragColor = vec4(vec3(0.03, 0.22, 0.75) * exp(-d * d * 7.0) * (1.0 - smoothstep(0.7, 1.0, d)) * gain, opacity);
    }`,
})
const aside = { noMerge: true, noBake: true }
const where = new THREE.Vector3(), stretch = new THREE.Vector3(), turn = new THREE.Quaternion()

// Clickable object with its gem and, under the pointer, its name.
export function Hotspot({ id, label, marker = [0, 1, 0], children }) {
  const { select, selected } = useContext(SelectContext)
  const focused = selected === id
  const lang = useLang()
  const [hover, setHover] = useState(false)
  const [body] = useState(gemMaterial)
  const [glow] = useState(haloMaterial)
  const anchor = useRef()
  const crystal = useRef()
  const halo = useRef()
  const grown = useRef(1)
  useFrame(({ camera, clock, size }, delta) => {
    const a = anchor.current
    if (!a) return
    const { t } = timeState
    a.parent.matrixWorld.decompose(where, turn, stretch)
    where.set(...marker).applyMatrix4(a.parent.matrixWorld)
    // About the same size on screen wherever it hangs: a little smaller far away, never large up close.
    const away = camera.position.distanceTo(where)
    const pixel = 2 * away * Math.tan(camera.fov * Math.PI / 360) / size.height
    const height = THREE.MathUtils.clamp((42 - 1.6 * Math.min(away, 10)) * pixel, 0.05, 0.215)
    grown.current = THREE.MathUtils.damp(grown.current, hover ? 1.3 : 1, 12, delta)
    const k = height / GEM * grown.current * Math.abs(2 * t - 1)
    a.scale.set(k / stretch.x, k / stretch.y, k / stretch.z)
    a.position.y = marker[1] + Math.sin(clock.elapsedTime * 1.75 + marker[0]) * 0.12 * height / stretch.y
    crystal.current.rotation.y += delta * (hover ? 1.6 : 0.6)
    halo.current.quaternion.copy(turn).invert().multiply(camera.quaternion)
    // Preserve the raycast target when the camera flies up to a display.
    const { opacity, gain } = body.uniforms
    opacity.value = THREE.MathUtils.damp(opacity.value, focused ? 0 : 0.97, 12, delta)
    gain.value = THREE.MathUtils.damp(gain.value, (hover ? 2.3 : 1.55) * (1 - 0.36 * t), 12, delta)
    glow.uniforms.opacity.value = opacity.value
    glow.uniforms.gain.value = (hover ? 1.1 : 0.55) * (1 - 0.55 * t)
  })
  return (
    <group
      onClick={(e) => {
        e.stopPropagation()
        select(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHover(true)
        document.body.style.cursor = 'var(--cursor-hover)'
      }}
      onPointerOut={() => {
        setHover(false)
        document.body.style.cursor = ''
      }}
    >
      {children}
      {marker && (
        // after the window's view and glass (renderOrder 1 to 3), which would paint over it
        <group ref={anchor} position={marker} userData={aside}>
          <mesh ref={halo} geometry={gemParts().halo} material={glow} renderOrder={4} userData={aside} />
          <mesh ref={crystal} geometry={gemParts().crystal} material={body} renderOrder={5} userData={aside} />
          {hover && !focused && (
            <Html position={[0, 0.2, 0]} center style={{ pointerEvents: 'none' }}>
              <div className="hotspot-label"><Icon name={id} />{HOTSPOT_LABELS[lang][id] ?? label}</div>
            </Html>
          )}
        </group>
      )}
    </group>
  )
}
