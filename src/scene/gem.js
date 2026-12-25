import * as THREE from 'three'

// The gem over everything that can be opened: a slim crystal cut in six, lit by
// the shader itself so that it reads the same in both rooms, in a soft halo.
export const GEM = 0.165 // height of the crystal below, in metres
let gem
export function gemParts() {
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
export const gemMaterial = () => new THREE.ShaderMaterial({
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
export const haloMaterial = () => new THREE.ShaderMaterial({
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
