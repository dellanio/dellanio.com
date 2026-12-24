import * as THREE from 'three'
import { skyGlsl, skyUniforms } from './sky'
import { sunLight, street } from './shading'

// The river. Each ripple mirrors a slightly different part of the row of
// houses, so the reflection is looked up along the ray it really sends out:
// where that ray meets the river wall or the façades, in a picture of the scene
// taken from under the water (`mirror`). Beyond that picture there is only sky.
export const LEVEL = -1.5

export function buildWater(textures, temporal) {
  const uniforms = {
    ...skyUniforms(textures), tMirror: { value: null }, mirrorView: { value: new THREE.Matrix4() }, tRipples: { value: textures.ripples },
    time: { value: 0 }, frame: { value: 0 }, sunColor: { value: sunLight }, haze: street.sHaze, mirrorSize: { value: 1 },
  }
  const g = new THREE.PlaneGeometry(900, 121)
  g.rotateX(-Math.PI / 2)
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({
    name: 'streetWater', uniforms, toneMapped: false, defines: { TAPS: temporal ? 4 : 9, TEMPORAL: temporal ? 1 : 0 },
    vertexShader: 'varying vec3 vAt; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `
      varying vec3 vAt;
      uniform sampler2D tMirror, tRipples;
      uniform mat4 mirrorView;
      uniform float time, frame, mirrorSize;
      uniform vec3 sunColor;
      uniform vec4 haze;
      ${skyGlsl}
      // One size of ripple drifting over the river: adds its slope, and what the
      // distance has smoothed away as spread.
      void ripple(vec2 p, float size, vec2 drift, float turn, float steep, inout vec2 slope, inout float spread) {
        float c = cos(turn), s = sin(turn);
        mat2 m = mat2(c, s, -s, c);
        vec2 uv = m * (p - drift * time) / size;
        vec2 got = (texture2D(tRipples, uv).rg - 0.5) / 0.16;
        float lod = log2(max(length(dFdx(uv)), length(dFdy(uv))) * 512.0);
        slope += got * m * steep;
        spread += steep * steep * clamp((lod - 1.5) / 6.0, 0.0, 1.0) * 0.32; // every octave has its share of the slope
      }
      vec3 mirrored(vec3 r, float blur) {
        vec3 sky = streetSky(r, blur + 1.0);
        float z = r.z < 0.0 ? 22.05 : 142.0;
        float t = (z - vAt.z) / (abs(r.z) < 1e-4 ? 1e-4 : r.z);
        if (r.z < 0.0 && vAt.y + r.y * t > 0.02) t = -vAt.z / r.z;
        vec4 q = mirrorView * vec4(vAt + r * min(t, 900.0), 1.0);
        if (q.w <= 0.0) return sky;
        vec2 uv = q.xy / q.w * 0.5 + 0.5;
        vec2 edge = smoothstep(vec2(0.0), vec2(0.03), uv) * smoothstep(vec2(0.0), vec2(0.03), 1.0 - uv);
        vec4 seen = textureLod(tMirror, clamp(uv, 0.002, 0.998), blur);
        // the picture is empty where the sky is: its colour already carries its cover
        return mix(sky, seen.rgb + sky * (1.0 - seen.a), edge.x * edge.y);
      }
      float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        vec3 view = cameraPosition - vAt;
        float far = length(view);
        view /= far;
        vec2 slope = vec2(0.0);
        float spread = 0.00002;
        float gust = 0.62 + 0.6 * smoothstep(0.35, 0.65, texture2D(tRipples, vAt.xz / 170.0 + time * 0.0011).b);
        ripple(vAt.xz, 31.0, vec2(0.5, 0.12), 0.3, 0.013, slope, spread);
        ripple(vAt.xz, 11.3, vec2(0.42, 0.2), -0.35, 0.026 * gust, slope, spread);
        ripple(vAt.xz, 4.1, vec2(0.33, -0.05), 0.2, 0.031 * gust, slope, spread);
        ripple(vAt.xz, 1.37, vec2(0.2, 0.09), 0.75, 0.027 * gust, slope, spread);
        float turn = TEMPORAL == 1 ? 6.2831853 * noise(gl_FragCoord.xy + 5.588238 * frame) : 0.7;
        vec3 seen = vec3(0.0);
        float share = 0.0;
        for (int i = 0; i < TAPS; i++) {
          float a = float(i) * 2.3999632 + turn;
          float u = (float(i) + (TEMPORAL == 1 ? noise(gl_FragCoord.yx + 3.1 * frame + 17.0) : 0.5)) / float(TAPS);
          vec2 s = slope + sqrt(-2.0 * log(max(1.0 - u * 0.985, 1e-3)) * spread) * vec2(cos(a), sin(a));
          vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
          float facing = max(dot(n, view), 0.02);
          vec3 r = reflect(-view, n);
          r.y = abs(r.y) + 0.002;
          float f = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
          seen += mirrored(normalize(r), TEMPORAL == 1 ? 0.0 : 1.4) * f;
          share += f;
        }
        seen /= float(TAPS);
        share /= float(TAPS);
        // the river itself: brown with silt, lit by the sky and the low sun
        vec3 body = vec3(0.052, 0.047, 0.031) * vec3(0.58, 0.49, 0.44);
        vec3 c = seen + body * (1.0 - share);
        // the sun on the ripples
        vec3 h = normalize(view + sunDir), n = normalize(vec3(-slope.x, 1.0, -slope.y));
        float rough = spread * 2.0 + 0.0009, cosine = max(dot(n, h), 1e-3), tan2 = 1.0 / (cosine * cosine) - 1.0;
        float d = exp(-tan2 / rough) / (3.1415927 * rough * pow(cosine, 4.0));
        c += sunColor * min(d * (0.02 + 0.98 * pow(1.0 - max(dot(view, h), 0.0), 5.0)) / (4.0 * max(view.y, 0.05)), 30.0) * 0.6;
        c = mix(c, haze.rgb, 1.0 - exp(-far * haze.w));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }))
  water.position.set(0, LEVEL, 22.05 + 60.5)
  water.renderOrder = 5
  return water
}

// The scene from the mirrored eye, only what stands above the water.
export class Mirror {
  constructor(share, water, hidden) {
    Object.assign(this, { share, water, hidden })
    this.camera = new THREE.PerspectiveCamera()
    this.target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    this.clear = new THREE.Color()
  }

  render(gl, scene, eye, width, height) {
    const w = Math.max(2, Math.round(width * this.share)), h = Math.max(2, Math.round(height * this.share))
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h)
    const c = this.camera, u = this.water.material.uniforms
    eye.updateMatrixWorld()
    const at = new THREE.Vector3().setFromMatrixPosition(eye.matrixWorld)
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(eye.matrixWorld)
    const up = new THREE.Vector3(0, 1, 0).transformDirection(eye.matrixWorld)
    c.position.set(at.x, 2 * LEVEL - at.y, at.z)
    c.up.set(up.x, -up.y, up.z)
    c.lookAt(at.x + forward.x, 2 * LEVEL - at.y - forward.y, at.z + forward.z)
    // a little wider than the eye, for the ripples that look past its edge
    c.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(eye.fov / 2)) * 1.16))
    c.aspect = eye.aspect
    c.near = eye.near
    c.far = eye.far
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    u.mirrorView.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    // near plane laid on the water (E. Lengyel), as in three's Reflector
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, LEVEL, 0)).applyMatrix4(c.matrixWorldInverse)
    const P = c.projectionMatrix.elements, cut = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const q = new THREE.Vector4((Math.sign(cut.x) + P[8]) / P[0], (Math.sign(cut.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14])
    cut.multiplyScalar(2 / cut.dot(q))
    P[2] = cut.x; P[6] = cut.y; P[10] = cut.z + 1; P[14] = cut.w
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()

    for (const o of [this.water, ...this.hidden]) o.visible = false
    const before = gl.getRenderTarget(), alpha = gl.getClearAlpha(), autoClear = gl.autoClear
    gl.getClearColor(this.clear)
    gl.setClearColor(0x000000, 0)
    gl.autoClear = true
    gl.setRenderTarget(this.target)
    gl.render(scene, c)
    gl.setRenderTarget(before)
    gl.setClearColor(this.clear, alpha)
    gl.autoClear = autoClear
    for (const o of [this.water, ...this.hidden]) o.visible = true
    u.tMirror.value = this.target.texture
  }

  dispose() { this.target.dispose() }
}
