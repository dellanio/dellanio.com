import * as THREE from 'three'
import { bindOffice } from '../render/shading'

// The caramelo's coat: layers of the same skin, each a little further out along
// the lie of the hair and cut into strands (one draw, one instance a layer).
// Phones keep the painted skin alone.
const NEAR = 14, FAR = 6

// Lines the hair follows, from the nose to the tail and down each leg, in the model's metres.
const LINES = [
  [[-0.19, 0.08, 0.38], [-0.205, 0.15, 0.29], [-0.22, 0.2, 0.17], [-0.24, 0.22, 0.04], [-0.19, 0.24, -0.1], [-0.05, 0.25, -0.22], [0.12, 0.24, -0.28], [0.25, 0.19, -0.25], [0.335, 0.11, -0.19], [0.37, 0.06, -0.08], [0.395, 0.04, 0.01], [0.41, 0.03, 0.12]],
  [[0.13, 0.22, -0.24], [0.145, 0.17, -0.14], [0.2, 0.11, -0.07], [0.3, 0.05, -0.07], [0.26, 0.03, 0.02], [0.2, 0.02, 0.13]],
  [[0.2, 0.04, -0.01], [0.14, 0.03, 0.03], [0.09, 0.02, 0.08]],
  [[-0.1, 0.14, -0.01], [-0.06, 0.06, 0.09], [-0.16, 0.04, 0.17], [-0.32, 0.03, 0.29]],
  [[-0.35, 0.14, 0], [-0.365, 0.06, 0.13], [-0.39, 0.03, 0.31]],
].map((line) => line.map((p) => new THREE.Vector3(...p)))
const TAIL = 8 // the first line's segments from here on are the tail
const NOSE = new THREE.Vector3(-0.19, 0.06, 0.37)
export const EYES = [new THREE.Vector3(-0.2505, 0.1075, 0.3185), new THREE.Vector3(-0.1755, 0.1175, 0.3115)]
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// Lie and length of the hair at every point of the skin, worked out in its
// sleeping pose. Also fills the tail out, which in the scan ends in a spike.
export function combFur(geometry) {
  const { position: p, normal: n, skinWeight } = geometry.attributes
  const at = new THREE.Vector3(), near = new THREE.Vector3(), best = new THREE.Vector3(), normal = new THREE.Vector3()
  const segment = new THREE.Line3()
  let fur = new Float32Array(p.count * 4)
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i)
    let d = Infinity, tail = 0, leg = 0, on = 0
    LINES.forEach((line, l) => {
      for (let s = 0; s < line.length - 1; s++) {
        segment.set(line[s], line[s + 1])
        const t = segment.closestPointToPointParameter(at, true)
        segment.at(t, near)
        const far = near.distanceTo(at) * (l ? 1.6 : 1) // the trunk wins ties
        if (far >= d) continue
        d = far
        on = s + t
        best.subVectors(line[s + 1], line[s]).normalize()
        tail = l ? 0 : step(TAIL - 0.6, TAIL + 0.8, on)
        leg = l ? step(0.35, 0.85, on / (line.length - 1)) : 0
      }
    })
    if (tail > 0) {
      const last = LINES[0].length - 1, s = Math.min(Math.floor(on), last - 1)
      segment.set(LINES[0][s], LINES[0][s + 1]).closestPointToPoint(at, false, near)
      at.sub(near).multiplyScalar(1 + 0.32 * tail * step(0, 0.5, last - on)).add(near)
      at.y = Math.max(at.y, 0.004)
    }
    p.setXYZ(i, at.x, at.y, at.z)
    best.y -= 0.35 * (1 - tail) // and down the flanks
    best.addScaledVector(normal.fromBufferAttribute(n, i), -best.dot(normal)).normalize()
    const nose = at.distanceTo(NOSE)
    const face = step(0.05, 0.2, nose)
    const length = nose < 0.036 ? 0 : (0.0035 + 0.0085 * face) * (1 - 0.7 * leg) * step(0.012, 0.034, Math.min(...EYES.map((eye) => at.distanceTo(eye)))) + 0.012 * tail
    fur.set([best.x, best.y, best.z, length * step(0.0, 0.02, at.y + 0.004)], i * 4)
  }
  // smooth it over neighbours, joining the points Draco split at the seams
  const ids = new Map(), id = new Uint32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 5000)).join()
    if (!ids.has(key)) ids.set(key, ids.size)
    id[i] = ids.get(key)
  }
  const index = geometry.index.array
  for (let pass = 0; pass < 5; pass++) {
    const sum = new Float32Array(ids.size * 5)
    const add = (a, b) => { for (let k = 0; k < 4; k++) sum[id[a] * 5 + k] += fur[b * 4 + k]; sum[id[a] * 5 + 4]++ }
    for (let i = 0; i < index.length; i += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) add(index[i + a], index[i + b])
    fur = fur.map((_, k) => { const j = id[k >> 2] * 5; return sum[j + (k & 3)] / Math.max(sum[j + 4], 1) })
  }
  geometry.setAttribute('fur', new THREE.BufferAttribute(fur, 4))
  // the resting place of each point, and how grey it has gone: only the muzzle;
  // below zero, the foreleg it slept on, which the scan left bare and pale
  const rest = new Float32Array(p.count * 4)
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i)
    rest.set([at.x, at.y, at.z, step(0.125, 0.045, at.distanceTo(NOSE)) * step(0.5, 0.2, skinWeight.getX(i)) - step(0.24, 0.16, at.distanceTo(NOSE)) * step(0.5, 0.8, skinWeight.getX(i))], i * 4)
  }
  geometry.setAttribute('rest', new THREE.BufferAttribute(rest, 4))
}

const grey = `
  float oLight = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
  diffuseColor.rgb = mix(diffuseColor.rgb, oLight * vec3(1.42, 1.34, 1.22), 0.72 * max(vRest.w, 0.0) * smoothstep(0.02, 0.12, oLight));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.28, 0.11) * min(oLight * 3.0, 1.0), max(-vRest.w, 0.0));
`
// Skin under the hair: its muzzle gone grey, and the shade between the roots.
// With or without hair it is the same program, so that losing it is free.
export function skin(material, furry) {
  material.onBeforeCompile = (shader) => {
    bindOffice(shader)
    shader.uniforms.furry = { value: furry ? 1 : 0 }
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec4 rest;\nattribute vec4 fur;\nvarying vec4 vRest;\nvarying float vFurry;\nvoid main() {\n  vRest = rest;\n  vFurry = fur.w;')
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float furry;\nvarying vec4 vRest;\nvarying float vFurry;\nvoid main() {')
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + grey + 'diffuseColor.rgb *= 1.0 - 0.4 * furry * smoothstep(0.0, 0.006, vFurry);')
  }
  material.customProgramCacheKey = () => 'caramelo'
  return material
}

export function growFur(dog) {
  const { geometry } = dog
  const layers = new THREE.InstancedBufferGeometry()
  layers.index = geometry.index
  layers.attributes = geometry.attributes
  layers.morphAttributes = geometry.morphAttributes
  layers.morphTargetsRelative = geometry.morphTargetsRelative
  layers.instanceCount = NEAR
  const uniforms = { layers: { value: NEAR } }
  const hair = dog.material.clone()
  hair.roughness = 0.62
  hair.normalScale.setScalar(0.6)
  hair.onBeforeCompile = (shader) => {
    bindOffice(shader)
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `
uniform float layers;
attribute vec4 rest;
attribute vec4 fur;
varying vec4 vRest;
varying vec3 vLie;
varying float vHeight;
void main() {
  vRest = rest;
  // outermost first, so that what it hides is never shaded
  vHeight = 1.0 - float(gl_InstanceID) / layers;`)
      .replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
  {
    vec3 lie = normalize(normal * mix(1.0, 0.55, vHeight) + fur.xyz * mix(0.6, 1.5, vHeight));
    transformed += lie * fur.w * vHeight;
    if (fur.w < 0.0008) transformed = vec3(sqrt(-layers)); // the nose and the soles are bare
    vLie = normalMatrix * fur.xyz;
  }`)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `
varying vec4 vRest;
varying vec3 vLie;
varying float vHeight;
vec4 strand(vec3 c) {
  vec4 p = fract(c.xyzx * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}
void main() {`)
      .replace('#include <map_fragment>', `
  vec3 oCell = vRest.xyz * 640.0;
  vec4 oRandom = strand(floor(oCell));
  // locks: neighbouring hairs that end together
  float oLock = strand(floor(vRest.xyz * 105.0 + oRandom.xyz * 0.5)).x;
  float oReach = mix(0.35, 1.0, oRandom.x) * mix(0.72, 1.0, oLock);
  if (vHeight > oReach || length(fract(oCell) - 0.5 - (oRandom.yzw - 0.5) * 0.5) > mix(0.66, 0.3, vHeight / oReach)) discard;
#include <map_fragment>
${grey}
  diffuseColor.rgb *= mix(0.62, 1.16, vHeight) * mix(0.86, 1.12, oRandom.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, 1.24, 1.02), step(0.78, oRandom.z) * vHeight); // sun-bleached tips`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(normal + vLie * 0.25 + (oRandom.xyz - 0.5) * 0.5);`)
  }
  hair.customProgramCacheKey = () => 'caramelo-fur'
  const coat = new THREE.SkinnedMesh(layers, hair)
  coat.name = 'Pelo'
  coat.morphTargetInfluences = dog.morphTargetInfluences
  coat.morphTargetDictionary = dog.morphTargetDictionary
  coat.receiveShadow = true
  coat.raycast = () => {}
  coat.userData = { noBake: true, still: true }
  coat.boundingSphere = dog.boundingSphere
  const eye = new THREE.Vector3(), here = new THREE.Vector3()
  coat.onBeforeRender = (gl, scene, camera) => {
    // fewer layers from across the room
    const far = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(here.setFromMatrixPosition(coat.matrixWorld)) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    uniforms.layers.value = layers.instanceCount = far > 1 ? FAR : NEAR
  }
  dog.add(coat)
  coat.bind(dog.skeleton, dog.bindMatrix)
  return coat
}
