import React from 'react'
import * as THREE from 'three'
import { canvasMap } from './sideboardFinish'

// Copo americano. Profile coordinates in mm, from the foot up to the
// rolled lip, then down the inside of the glass to its heavy base.
const segments = 60
function lathe(profile, deform) {
  const mesh = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments)
  const { position } = mesh.attributes
  for (let i = 0; i < position.count; i++) {
    const a = 2 * Math.PI * Math.floor(i / profile.length) / segments
    const [r, h] = deform(profile[i % profile.length], a)
    position.setXYZ(i, Math.sin(a) * r, h, Math.cos(a) * r)
  }
  mesh.computeVertexNormals()
  // The lathe splits UVs at the first meridian. Smooth its reflections.
  const { normal } = mesh.attributes
  for (let i = 0; i < profile.length; i++) {
    const j = segments * profile.length + i
    const n = new THREE.Vector3().fromBufferAttribute(normal, i)
      .add(new THREE.Vector3().fromBufferAttribute(normal, j)).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
    normal.setXYZ(j, n.x, n.y, n.z)
  }
  return mesh.scale(0.001, 0.001, 0.001)
}

const shell = lathe([
  [0, 1.6], [23, 1.6], [25, 0], [27, 0], [28.5, 1.6], [29, 4],
  [29.4, 8], [30, 13, 1], [33.8, 67, 1], [34, 72, 0.7], [34.3, 75],
  [34.7, 76], [34.8, 77], [34.6, 78], [36, 103.5],
  [35.8, 104.6], [34.9, 105], [34, 104.6], [33.7, 103.5],
  [32, 76], [26.2, 11], [24.5, 8.5], [21, 8], [0, 8],
], ([r, h, flute = 0], a) => [r - flute * (0.5 + 0.5 * Math.cos(10 * a)) ** 2, h])
// Morph batches the four shells in table space. Keep local height in the UVs.
for (let i = 0; i < shell.attributes.uv.count; i++) {
  shell.attributes.uv.setY(i, shell.attributes.position.getY(i) * 1000)
}

// Analytic reflections of the overhead strip and cooler on the pressed glass.
// One transparent pass, including the inside wall, without a transmission pass.
const glass = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: `
    varying vec3 vNormalView, vEye;
    varying float vHeight;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.);
      vEye = -mv.xyz;
      vHeight = uv.y;
      vNormalView = normalMatrix * normal;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    varying vec3 vNormalView, vEye;
    varying float vHeight;
    float strip(float delta, float width){
      // Broaden subpixel glints without adding energy as the camera recedes.
      float span = max(width, 0.48 * fwidth(delta));
      float x = delta / span;
      return (width / span) / (1. + x*x);
    }
    void main(){
      vec3 n = normalize(vNormalView);
      vec3 eye = normalize(vEye);
      vec3 r = reflect(-eye, n) * mat3(viewMatrix);
      float f = pow(1. - clamp(dot(n, eye), 0., 1.), 3.);
      float rim = smoothstep(102.7, 104.7, vHeight);
      float base = 1. - smoothstep(6., 11., vHeight);
      float warm = strip(r.x - 0.28, 0.072) * (0.49 + 0.51*smoothstep(25.,87.,vHeight))
                 + 0.55 * strip(r.y - 0.82, 0.09);
      float cool = strip(r.z + 0.12, 0.054) * smoothstep(0.15, 0.9, r.x)
                 * (1. - 0.54*smoothstep(52.,99.,vHeight));
      float glint = warm + cool;
      vec3 tint = mix(vec3(0.025,0.035,0.045), vec3(0.44,0.48,0.49), f);
      tint += vec3(1.45,1.12,0.74)*warm + vec3(0.7,1.24,1.68)*cool;
      tint += vec3(0.52,0.48,0.4)*rim + vec3(0.16,0.115,0.052)*base;
      float alpha = 0.08 + 0.48*f + 0.43*rim + 0.24*base + 0.61*glint;
      gl_FragColor = vec4(tint, min(alpha, 0.94));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})

// The tiny bubbles are part of a shared, mipmapped texture rather than
// hundreds of transparent meshes. The head uses the top quarter of the atlas.
const bubbles = canvasMap(1024, 512, g => {
  let seed = 824
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 4400; i++) {
    const foam = i < 4150
    const x = random() * 1024
    const y = foam ? random() * 128 : 135 + random() * 377
    const r = 0.6 + random() ** 3 * (foam ? 2.8 : 1.6)
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fillStyle = foam ? 'rgba(144,103,56,0.18)' : 'rgba(115,52,6,0.34)'
    g.fill()
    if (!foam) {
      g.beginPath()
      g.arc(x - r * 0.25, y - r * 0.35, r * 0.57, 0, Math.PI * 2)
      g.fillStyle = '#fff'
      g.fill()
    }
  }
})

// The amber gradient approximates transmitted light through the lager.
// Both liquid and froth follow the tapered inner wall at their actual height.
function pour(fill) {
  const level = 105 * fill
  const top = level + (fill > 0.7 ? 12 : 9)
  const radius = h => 25.25 + 0.088 * Math.min(h, 76) + 0.06 * Math.max(h - 76, 0)
  const profile = [
    [0, 8.2, '#8b3906'], [23, 8.2, '#ad4602'], [26, 11, '#ef8503'],
    [radius(15), 15, '#fca51c'], [radius(level * 0.55), level * 0.55, '#dd8305'],
    [radius(level - 3), level - 3, '#bc6003'], [radius(level), level, '#e5971e'],
    [radius(level), level + 0.6, '#e8bb78'], [radius(level + 3), level + 3, '#fff1c9'],
    [radius(top), top, '#ffedca'], [radius(top) - 1.4, top - 1, '#fff8e7'],
    [23, top - 1.3, '#fff5db'], [14, top - 0.6, '#fff6e1'], [6, top - 0.8, '#fff3d4'], [0, top - 1, '#fff6dd'],
  ]
  const mesh = lathe(profile, ([r, h], a) => {
    const ripple = 0.68 * Math.sin(5*a) + 0.43 * Math.cos(11*a) + 0.32 * Math.sin(19*a)
    return [r, h + (h >= level ? ripple * r / 34 : 0)]
  })
  const colors = profile.map(([, , color]) => new THREE.Color(color))
  const { uv } = mesh.attributes
  const tint = []
  for (let i = 0; i < uv.count; i++) {
    const j = i % profile.length
    const a = uv.getX(i) * Math.PI * 2
    const gain = j < 7 ? 0.7 + 0.22 * Math.cos(10*a) + 0.16 * Math.sin(a) : 0.64 + 0.09 * Math.sin(a)
    tint.push(...colors[j].clone().multiplyScalar(gain).toArray())
    uv.setY(i, j < 7 ? 0.73 * profile[j][1] / level : 0.75 + (j - 7) / 28)
  }
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3))
  return mesh
}
const full = pour(0.82), half = pour(0.55)
const lager = new THREE.MeshBasicMaterial({ map: bubbles, vertexColors: true })
const contact = canvasMap(128, 128, g => {
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'rgba(45,15,0,0.8)')
  fade.addColorStop(0.54, 'rgba(45,15,0,0.65)')
  fade.addColorStop(1, 'rgba(45,15,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
})
const shade = new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false })
const footprint = new THREE.PlaneGeometry(0.096, 0.096).rotateX(-Math.PI / 2)

export function BeerGlass({ halfFull = false, ...props }) {
  return (
    <group name="BeerGlass" {...props}>
      <mesh geometry={footprint} material={shade} raycast={() => null} />
      {/* The generic batcher strips vertex colours from the beer gradient. */}
      <mesh geometry={halfFull ? half : full} material={lager} castShadow userData={{ noMerge: true }} />
      <mesh geometry={shell} material={glass} renderOrder={2} />
    </group>
  )
}
