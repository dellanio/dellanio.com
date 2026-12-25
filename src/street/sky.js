import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { sunDirection } from './shading'

// The dawn, computed once (bake/nuvens.py): the half above the horizon, middle
// towards the houses, and a finer picture of what one sees from the other bank.
const WINDOW = [-42, 42, 0, 24] // as in bake/nuvens.py: degrees to the right, and up
export const skyGlsl = /* glsl */ `
  uniform sampler2D tSky, tWindow;
  uniform vec3 sunDir;
  vec3 streetClouds(vec3 d) { // only for the picture itself: no smaller copies
    float right = atan(d.x, -d.z) * 57.29578, up = asin(clamp(d.y, 0.0, 1.0)) * 57.29578;
    vec2 uv = vec2((right - ${WINDOW[0].toFixed(1)}) / ${(WINDOW[1] - WINDOW[0]).toFixed(1)}, max(up / ${WINDOW[3].toFixed(1)}, 0.002));
    vec2 edge = min(uv, 1.0 - uv) * vec2(24.0, 6.0);
    float inside = clamp(edge.x, 0.0, 1.0) * clamp((1.0 - uv.y) * 6.0, 0.0, 1.0);
    vec3 e = vec3(0.0);
    if (inside > 0.0) e = textureLod(tWindow, uv, 0.0).rgb;
    e = mix(textureLod(tSky, vec2(0.5 + right / 360.0, max(up / 90.0, 0.0008)), 0.0).rgb, e, inside);
    e *= e;
    return e * 0.6 / max(1.0 - e, 0.004);
  }
  // lod counts from a picture 3072 wide, whatever size this one has
  vec3 streetSky(vec3 d, float lod) {
    lod += log2(float(textureSize(tSky, 0).x) / 3072.0);
    float up = asin(clamp(abs(d.y), 0.0, 1.0)) / 1.5707963;
    vec2 uv = vec2(0.5 + atan(d.x, -d.z) / 6.2831853, max(up, 0.0008));
    vec3 e = textureLod(tSky, uv, lod).rgb;
    e *= e;
    return e * 0.6 / max(1.0 - e, 0.004);
  }`

const vertexShader = `
  varying vec3 vDir;
  void main() {
    vec4 eye = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
    vDir = eye.xyz * mat3(viewMatrix);
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }`

export function skyUniforms({ sky, window }) {
  return { tSky: { value: sky }, tWindow: { value: window }, sunDir: { value: sunDirection } }
}

export function buildSky(textures) {
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    name: 'streetSky', uniforms: skyUniforms(textures), vertexShader, depthWrite: false, toneMapped: false,
    fragmentShader: `
      varying vec3 vDir;
      ${skyGlsl}
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = streetClouds(d) * (d.y < 0.0 ? 0.5 : 1.0);
        float s = dot(d, sunDir);
        c += vec3(1.0, 0.72, 0.42) * (30.0 * smoothstep(0.99994, 0.99998, s) + 0.5 * exp((s - 1.0) * 900.0));
        gl_FragColor = vec4(min(c, vec3(40.0)), 1.0);
      }`,
  }))
  sky.frustumCulled = false
  sky.renderOrder = 10 // only where nothing else was drawn
  return sky
}

// What windows and wet stone reflect: that sky over the dark line of the other
// bank, with the sun behind it, and the street below.
export function buildEnvironment(gl, textures) {
  const target = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false })
  target.texture.mapping = THREE.EquirectangularReflectionMapping
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: skyUniforms(textures), toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 vUv;
      ${skyGlsl}
      void main() {
        // three's layout: u = atan(z, x) / 2π + 0.5, v from the bottom up
        float a = (vUv.x - 0.5) * 6.2831853, b = (vUv.y - 0.5) * 3.1415927;
        vec3 d = vec3(cos(b) * cos(a), sin(b), cos(b) * sin(a));
        vec3 c = streetSky(d, 1.0);
        float line = 0.075 + 0.02 * sin(a * 23.0) + 0.016 * sin(a * 61.0 + 1.0) + 0.01 * sin(a * 140.0);
        if (d.z > 0.0) c = mix(vec3(0.07, 0.068, 0.062), c, smoothstep(line - 0.008, line + 0.008, d.y));
        c = mix(vec3(0.23, 0.19, 0.15), c, smoothstep(-0.03, 0.0, d.y));
        gl_FragColor = vec4(min(c, vec3(12.0)), 1.0);
      }`,
  }))
  const before = gl.getRenderTarget()
  gl.setRenderTarget(target)
  quad.render(gl)
  gl.setRenderTarget(before)
  const pmrem = new THREE.PMREMGenerator(gl)
  const result = pmrem.fromEquirectangular(target.texture)
  pmrem.dispose()
  quad.material.dispose()
  quad.dispose()
  target.dispose()
  return result.texture
}
