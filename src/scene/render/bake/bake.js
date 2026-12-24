import * as THREE from 'three'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { MeshBVH, MeshBVHUniformStruct, BVHShaderGLSL } from 'three-mesh-bvh'
import { ROOM, WINDOW } from '../../Room'
import { LAYOUT } from '../../layout'
// a plain path on purpose: an import would put the file in the published site
const skyUrl = '/src/scene/render/bake/sky.hdr'

// Development only: open a room with ?bake to path trace its indirect light on
// the GPU and store it in ../gi. Run it again after moving furniture, changing a
// material's colour or retuning a lamp.
//
// Light reaching the room: the sun, the HDR sky through the window, a broad
// soft opening behind the camera, every lamp and every glowing surface, over
// up to seven bounces. The stored result leaves out what the renderer adds
// live (direct sun and lamps), so nothing is counted twice: a glowing surface
// that stands for one of those lamps carries material.userData.lamp; one that would
// dye the room, material.userData.bounce (0 grey .. 1 its own colour).
// Thin tubes and LED strips, too small for paths to find, are aimed at instead:
// any object with userData.strip = { length, power }, along its own x axis.
const GRID = { min: [-7.4, 0.05, -4.42], max: [4.87, 3.25, 8.9], res: [32, 10, 34] }
const ATLAS = 512
// `front` is what closes the set behind the camera: an opening and its light.
const ROOMS = {
  day: {
    file: 'office', window: 0.6, wall: [0.72, 0.58, 0.36], range: 6,
    front: { x0: -5.6, x1: 3.4, y0: 0.5, y1: 2.9, radiance: [0.5, 0.52, 0.56] },
    tops: [['desk', LAYOUT.desk, 2.6 * LAYOUT.desk.scale[0], 1.25 * LAYOUT.desk.scale[2], 0.74, 48], ['sideboard', LAYOUT.sideboard, 5.0, 0.5, 1.2, 40]],
  },
  night: {
    file: 'boteco', window: 0, wall: [0.4, 0.29, 0.16], range: 2.5,
    front: { x0: -5.6, x1: 3.4, y0: 0.9, y1: 3.1, radiance: [0.42, 0.34, 0.26] },
    tops: [['bar', LAYOUT.bar, 4.96, 0.7, 1.3, 40], ['pool', LAYOUT.pool, 2.36, 1.2, 1.1, 32]],
  },
}
const OFFSET = 0.03

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)

// 64 x 64 linear copy of a texture's image, plus its average.
const images = new Map()
function pixels(texture) {
  if (!images.has(texture.uuid)) {
    const n = 64
    let entry = null
    const image = texture.image
    if (image && !image.data) {
      const c = document.createElement('canvas')
      c.width = c.height = n
      const g = c.getContext('2d', { willReadFrequently: true })
      g.drawImage(image, 0, 0, n, n)
      const raw = g.getImageData(0, 0, n, n).data
      const mean = [0, 0, 0, 0]
      const data = new Float32Array(n * n * 4)
      for (let i = 0; i < raw.length; i++) {
        data[i] = i % 4 === 3 ? raw[i] / 255 : lin(raw[i] / 255)
        mean[i % 4] += data[i] / (n * n)
      }
      entry = { n, data, mean }
    }
    images.set(texture.uuid, entry)
  }
  return images.get(texture.uuid)
}

function sample(texture, uv, i) {
  const px = texture && pixels(texture)
  if (!px || !uv) return px ? px.mean : [1, 1, 1, 1]
  texture.updateMatrix()
  const p = [0, 1, 2].map((k) => new THREE.Vector2().fromBufferAttribute(uv, i[k]).applyMatrix3(texture.matrix))
  const span = Math.max(p[0].distanceTo(p[1]), p[1].distanceTo(p[2]), p[2].distanceTo(p[0]))
  if (span > 0.8) return px.mean
  const wrap = (v) => v - Math.floor(v)
  const u = wrap((p[0].x + p[1].x + p[2].x) / 3)
  let v = wrap((p[0].y + p[1].y + p[2].y) / 3)
  if (texture.flipY) v = 1 - v
  const o = (Math.min(px.n - 1, Math.floor(v * px.n)) * px.n + Math.min(px.n - 1, Math.floor(u * px.n))) * 4
  return px.data.subarray(o, o + 4)
}

function collect(scene, wall) {
  const position = []
  const albedo = []
  const glow = []
  const push = (a, b, c, col, em) => {
    position.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    albedo.push(...col.map((v) => Math.min(0.86, Math.max(0.01, v))), 1)
    glow.push(...em, 1)
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const world = new THREE.Matrix4(), inst = new THREE.Matrix4()
  const skip = (o) => o.userData.noBake || (o.userData.mover && !o.userData.baked)
  const visit = (o) => {
    if (!o.visible || skip(o)) return
    o.children.forEach(visit)
    const m = o.material
    if (!o.isMesh || Array.isArray(m) || m.transparent || m.isShaderMaterial) return
    const { position: pos, uv, color } = o.geometry.attributes
    const index = o.geometry.index
    const count = (index ?? pos).count
    const total = o.isInstancedMesh ? o.count : 1
    for (let k = 0; k < total; k++) {
      world.copy(o.matrixWorld)
      if (o.isInstancedMesh) world.multiply((o.getMatrixAt(k, inst), inst))
      for (let t = 0; t < count; t += 3) {
        const i = [0, 1, 2].map((s) => (index ? index.getX(t + s) : t + s))
        a.fromBufferAttribute(pos, i[0]).applyMatrix4(world)
        if (a.z < -5.4) continue // the photo outside is lit by the sky itself
        b.fromBufferAttribute(pos, i[1]).applyMatrix4(world)
        c.fromBufferAttribute(pos, i[2]).applyMatrix4(world)
        const map = sample(m.map, uv, i)
        if (m.alphaTest > 0 && map[3] < 0.4) continue
        const tint = m.vertexColors && color ? [color.getX(i[0]), color.getY(i[0]), color.getZ(i[0])] : [1, 1, 1]
        const col = [m.color.r * map[0] * tint[0], m.color.g * map[1] * tint[1], m.color.b * map[2] * tint[2]]
        if (m.userData.bounce !== undefined) { // how much of its colour it lends to the room
          const grey = col[0] * 0.3 + col[1] * 0.59 + col[2] * 0.11
          for (const k of [0, 1, 2]) col[k] = grey + (col[k] - grey) * m.userData.bounce
        }
        let em = [0, 0, 0]
        if (m.userData.lamp) em = [0, 0, 0]
        else if (m.isMeshBasicMaterial) em = col
        else if (m.emissive && m.emissiveIntensity > 0) {
          const e = sample(m.emissiveMap, uv, i)
          em = [m.emissive.r * e[0], m.emissive.g * e[1], m.emissive.b * e[2]].map((v) => v * m.emissiveIntensity)
        }
        push(a, b, c, col, em)
      }
    }
  }
  visit(scene)
  // The set is open behind the camera; the real room wouldn't be.
  const quad = (p, q, r, s) => {
    const v = [p, q, r, s].map((x) => new THREE.Vector3(...x))
    push(v[0], v[1], v[2], wall, [0, 0, 0])
    push(v[0], v[2], v[3], wall, [0, 0, 0])
  }
  const { left: L, right: R, height: H, half, front: F } = ROOM
  quad([R, 0, F], [L, 0, F], [L, H, F], [R, H, F])
  quad([L, 0, F], [L, 0, half], [L, H, half], [L, H, F])
  quad([R, 0, half], [R, 0, F], [R, H, F], [R, H, half])
  return { position, albedo, glow, count: albedo.length / 4 }
}

function dataTexture(values, count) {
  const w = Math.ceil(Math.sqrt(count))
  const data = new Float32Array(w * w * 4)
  data.set(values)
  const t = new THREE.DataTexture(data, w, w, THREE.RGBAFormat, THREE.FloatType)
  t.needsUpdate = true
  return t
}

const TRACE = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  precision highp usampler2D;
  #define PI 3.141592653589793
  ${BVHShaderGLSL.common_functions}
  ${BVHShaderGLSL.bvh_struct_definitions}
  ${BVHShaderGLSL.bvh_ray_functions}
  #define LAMPS 12
  uniform BVH bvh;
  uniform sampler2D triColor, triGlow, sky;
  uniform vec3 sunDir, sunColor;
  uniform float skyScale;
  uniform vec4 lampPos[LAMPS], lampDir[LAMPS], lampColor[LAMPS], lampCone[LAMPS];
  uniform int lampCount;
  uniform vec4 window, front; // x0, y0, x1, y1
  uniform vec3 frontRadiance;
  #define STRIPS 8
  uniform vec3 stripFrom[STRIPS], stripTo[STRIPS], stripPower[STRIPS];
  uniform int stripCount;
  uniform float windowShare; // how often to look at the window rather than the front
  uniform int seed, steps, per;
  uvec4 rng;
  void start(uvec2 p) { rng = uvec4(p, uint(seed), p.x * 7919u + p.y); }
  float rand() {
    rng = rng * 1664525u + 1013904223u;
    rng.x += rng.y * rng.w; rng.y += rng.z * rng.x; rng.z += rng.x * rng.y; rng.w += rng.y * rng.z;
    rng ^= rng >> 16u;
    rng.x += rng.y * rng.w; rng.y += rng.z * rng.x; rng.z += rng.x * rng.y; rng.w += rng.y * rng.z;
    return float(rng.x) / 4294967296.0;
  }
  vec3 outside(vec3 d) {
    // Housefronts opposite, in the shade of the low sun behind them.
    if (d.y < 0.11) return vec3(0.95, 0.78, 0.62) * mix(0.55, 1.0, smoothstep(-0.25, 0.05, d.y));
    vec2 sunAz = normalize(sunDir.xz), az = normalize(d.xz);
    float rel = atan(sunAz.x * az.y - sunAz.y * az.x, dot(sunAz, az));
    return textureLod(sky, vec2(0.5 + rel / (2.0 * PI), 0.5 + asin(clamp(d.y, -1.0, 1.0)) / PI), 0.0).rgb * skyScale;
  }
  // One of the openings or strips, as radiance x solid angle; 'd' and 'far'
  // describe the ray that still has to get there.
  vec3 opening(vec3 p, out vec3 d, out float far) {
    float share = 1.0;
    if (stripCount > 0) {
      share = 0.4;
      if (rand() > share) {
        int i = min(int(rand() * float(stripCount)), stripCount - 1);
        vec3 axis = normalize(stripTo[i] - stripFrom[i]), to = mix(stripFrom[i], stripTo[i], rand()) - p;
        float dist = length(to), along = dot(to / dist, axis);
        d = to / dist;
        far = dist - 0.04;
        return stripPower[i] * sqrt(max(0.0, 1.0 - along * along)) / max(dist * dist, 0.004) * float(stripCount) / (1.0 - share);
      }
    }
    bool w = rand() < windowShare;
    vec4 r = w ? window : front;
    vec3 q = vec3(mix(r.x, r.z, rand()), mix(r.y, r.w, rand()), w ? ${(-ROOM.half - 0.21).toFixed(3)} : ${(ROOM.front - 0.02).toFixed(3)});
    vec3 to = q - p;
    float dist = length(to);
    d = to / dist;
    far = dist - 0.01;
    float facing = max(w ? -d.z : d.z, 0.0);
    float solid = (r.z - r.x) * (r.w - r.y) * facing / max(dist * dist, 0.02);
    return (w ? outside(d) / windowShare : frontRadiance / (1.0 - windowShare)) * min(solid, 6.0) / share;
  }
  vec3 lamp(vec3 p, vec3 n, out vec3 d, out float far) {
    int i = min(int(rand() * float(lampCount)), lampCount - 1);
    vec3 to = lampPos[i].xyz - p;
    float dist = length(to);
    d = to / dist;
    far = dist - 0.05;
    float fall = 1.0 / max(pow(dist, lampDir[i].w), 0.01);
    float x = lampPos[i].w > 0.0 ? dist / lampPos[i].w : 0.0;
    fall *= pow(clamp(1.0 - x * x * x * x, 0.0, 1.0), 2.0);
    if (lampCone[i].x > -1.0) fall *= smoothstep(lampCone[i].x, lampCone[i].y, dot(-d, lampDir[i].xyz));
    return lampColor[i].rgb * fall * max(dot(n, d), 0.0) * float(lampCount);
  }
  vec3 around(vec3 n) {
    float z = rand() * 2.0 - 1.0, a = rand() * 2.0 * PI, r = sqrt(max(0.0, 1.0 - z * z));
    return normalize(n * 1.0001 + vec3(r * cos(a), r * sin(a), z));
  }
  vec3 uniformly() {
    float z = rand() * 2.0 - 1.0, a = rand() * 2.0 * PI, r = sqrt(max(0.0, 1.0 - z * z));
    return vec3(r * cos(a), r * sin(a), z);
  }
  // One light path from p along 'first', plus one look at an opening.
  // A state machine with a single ray cast per step: the traversal is long, and
  // the shader compiler would otherwise copy it into every place that uses it.
  // Stages: 0 follow the path, 1 to the sun, 2 to an opening, 3 to a lamp.
  void trace(vec3 p, vec3 first, out vec3 along, out vec3 open, out vec3 openDir, out float inside) {
    along = open = vec3(0.0);
    inside = 0.0;
    vec3 through = vec3(1.0), n = vec3(0.0), d, pending;
    float far;
    int bounce = -1, stage = 2;
    pending = opening(p, d, far);
    openDir = d;
    for (int i = 0; i < steps; i++) {
      uvec4 f; vec3 fn, bary; float side, t;
      bool hit = bvhIntersectFirstHit(bvh, p, d, f, fn, bary, side, t);
      if (stage == 0) {
        if (!hit) break; // openings are sampled directly
        bounce++;
        if (bounce == 0 && side < 0.0 && t < 1.5) inside = 1.0;
        int wide = textureSize(triColor, 0).x, id = int(f.x / 3u);
        ivec2 at = ivec2(id % wide, id / wide);
        n = fn;
        p += d * t + n * 0.002;
        along += through * min(texelFetch(triGlow, at, 0).rgb, vec3(12.0));
        through *= texelFetch(triColor, at, 0).rgb;
      } else if (!hit || t > far) {
        if (bounce < 0) open = pending; else along += through / PI * pending;
      }
      stage++;
      bool ready = false;
      if (stage == 1) {
        d = sunDir; far = 40.0;
        pending = sunColor * max(dot(n, sunDir), 0.0);
        ready = pending.r > 0.0;
        if (!ready) stage = 2;
      }
      if (!ready && stage == 2) {
        pending = opening(p, d, far);
        pending *= max(dot(n, d), 0.0);
        ready = pending.r > 0.0;
        if (!ready) stage = 3;
      }
      if (!ready && stage == 3 && bounce >= 0) {
        pending = lamp(p, n, d, far);
        ready = pending.r > 0.0;
      }
      if (!ready) {
        if (bounce >= 6) break;
        if (bounce > 2) {
          float keep = max(through.r, max(through.g, through.b));
          if (rand() > keep) break;
          through /= keep;
        }
        d = bounce < 0 ? first : around(n);
        stage = 0;
      }
    }
    along = min(along, vec3(9.0)); // a rare bright path would leave a stain
  }
`

function tracer(fragmentShader, uniforms) {
  return new FullScreenQuad(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...uniforms, per: { value: 1 }, seed: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader,
  }))
}

// Flat receivers, each with a corner, two edges in metres and a facing direction.
function receivers(scene, tops) {
  const { left: L, right: R, height: H, half, front: F } = ROOM
  const list = [
    { name: 'floor', at: [L, 0, F], u: [R - L, 0, 0], v: [0, 0, -(F + half)], n: [0, 1, 0], density: 24, lift: 0.02 },
    { name: 'ceiling', at: [L, H, -half], u: [R - L, 0, 0], v: [0, 0, F + half], n: [0, -1, 0], density: 11 },
    { name: 'back', at: [L, 0, -half], u: [R - L, 0, 0], v: [0, H, 0], n: [0, 0, 1], density: 24 },
    { name: 'right', at: [R, 0, -half], u: [0, 0, 2 * half], v: [0, H, 0], n: [-1, 0, 0], density: 24 },
    { name: 'left', at: [L, 0, half], u: [0, 0, -2 * half], v: [0, H, 0], n: [1, 0, 0], density: 12 },
  ]
  // Table tops: found by casting down, so they follow the models.
  const ray = new THREE.Raycaster()
  const top = (name, { position, rotation = [0, 0, 0] }, w, d, from, density) => {
    const m = new THREE.Matrix4().makeRotationY(rotation[1]).setPosition(...position)
    const hits = []
    for (const [fx, fz] of [[-0.42, 0.4], [0.42, 0.4], [0.3, 0.42], [-0.2, 0.42], [0, 0.42]]) {
      ray.set(new THREE.Vector3(fx * w, from, fz * d).applyMatrix4(m), new THREE.Vector3(0, -1, 0))
      const meshes = []
      scene.traverseVisible((o) => { if (o.isMesh && !o.material.transparent && !o.isInstancedMesh) meshes.push(o) })
      const hit = meshes.flatMap((o) => { const r = []; THREE.Mesh.prototype.raycast.call(o, ray, r); return r }).sort((p, q) => p.distance - q.distance)[0]
      if (hit) hits.push(hit.point.y)
    }
    hits.sort((p, q) => p - q)
    const y = hits[hits.length >> 1]
    const x = new THREE.Vector3().setFromMatrixColumn(m, 0), z = new THREE.Vector3().setFromMatrixColumn(m, 2)
    const at = new THREE.Vector3(-w / 2, 0, d / 2).applyMatrix4(m).setY(y)
    console.info('[bake]', name, 'top at', y?.toFixed(3), hits.map((h) => h.toFixed(3)).join(' '))
    list.push({ name, at: at.toArray(), u: x.multiplyScalar(w).toArray(), v: z.multiplyScalar(-d).toArray(), n: [0, 1, 0], density, lift: 0.006 })
  }
  for (const args of tops) top(...args)
  // Pack the maps into the atlas, largest first, tracking every maximal free rectangle.
  const boxes = list.map((p) => ({ p, w: Math.ceil(new THREE.Vector3(...p.u).length() * p.density) + 2, h: Math.ceil(new THREE.Vector3(...p.v).length() * p.density) + 2 }))
  boxes.sort((p, q) => q.w * q.h - p.w * p.h)
  let free = [[0, 0, ATLAS, ATLAS]]
  for (const { p, w, h } of boxes) {
    const fit = free.filter((f) => f[2] >= w && f[3] >= h).sort((f, g) => Math.min(f[2] - w, f[3] - h) - Math.min(g[2] - w, g[3] - h))[0]
    if (!fit) throw new Error(`no room in the light atlas for ${p.name} (${w}x${h})`)
    const [x, y] = fit
    p.rect = [x, y, w, h]
    free = free.flatMap((f) => {
      const [fx, fy, fw, fh] = f
      if (x >= fx + fw || y >= fy + fh || x + w <= fx || y + h <= fy) return [f]
      return [[fx, fy, x - fx, fh], [x + w, fy, fx + fw - x - w, fh], [fx, fy, fw, y - fy], [fx, y + h, fw, fy + fh - y - h]].filter((r) => r[2] > 0 && r[3] > 0)
    })
  }
  return list
}

const save = (name, body) => fetch(`/__gi/${name}`, { method: 'POST', body }).then((r) => { if (!r.ok) throw new Error(`could not save ${name}`) })
const breathe = () => new Promise((r) => setTimeout(r))

export async function bake(gl, scene, { spp = 1, room = 'day' } = {}) {
  const { file, window: windowShare, wall, front, range: limit, tops } = ROOMS[room]
  const began = performance.now()
  gl.getContext().getExtension('EXT_float_blend')
  scene.updateMatrixWorld(true)
  const mesh = collect(scene, wall)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(mesh.position, 3))
  const bvh = new MeshBVH(geometry, { maxLeafTris: 2 })
  const struct = new MeshBVHUniformStruct()
  struct.updateFrom(bvh)
  console.info('[bake]', mesh.count, 'triangles', Math.round(performance.now() - began), 'ms')

  const sky = await new RGBELoader().setDataType(THREE.FloatType).loadAsync(skyUrl)
  sky.wrapS = THREE.RepeatWrapping
  let sun
  const lamps = [], strips = []
  scene.traverseVisible((o) => {
    if (o.userData.strip) strips.push(o)
    if (o.isDirectionalLight) sun = o
    else if ((o.isSpotLight || o.isPointLight) && o.intensity > 0.01 && !o.userData.noBake) lamps.push(o)
  })
  const v = () => new THREE.Vector3()
  const sunDir = v().setFromMatrixPosition(sun.matrixWorld).sub(v().setFromMatrixPosition(sun.target.matrixWorld)).normalize()
  // The visible sun is dimmed so the rug keeps its texture, as a photographer would
  // hold the highlights back; what it bounces into the room stays at full strength.
  const sunlight = sun.intensity * 2.4
  // A clear morning sky lights the ground about a fifth as much as the sun does face-on.
  let flux = 0
  const { width: sw, height: sh, data } = sky.image
  for (let y = 0; y < sh / 2; y++) { // rows run from the zenith down
    const e = (0.5 - (y + 0.5) / sh) * Math.PI
    for (let x = 0; x < sw; x++) flux += data[(y * sw + x) * 4 + 1] * Math.sin(e) * Math.cos(e) * (Math.PI / sh) * ((2 * Math.PI) / sw)
  }
  const ends = (side) => Array.from({ length: 8 }, (_, i) => (strips[i] ? strips[i].localToWorld(v().set((side * strips[i].userData.strip.length) / 2, 0, 0)) : v()))
  const pad = (list) => Array.from({ length: 12 }, (_, i) => list[i] ?? new THREE.Vector4())
  const cone = (l) => (l.isSpotLight ? new THREE.Vector4(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)), 0, 0) : new THREE.Vector4(-2, -2, 0, 0))
  const uniforms = {
    bvh: { value: struct },
    triColor: { value: dataTexture(mesh.albedo, mesh.count) },
    triGlow: { value: dataTexture(mesh.glow, mesh.count) },
    sky: { value: sky },
    skyScale: { value: (0.2 * sunlight) / flux },
    sunDir: { value: sunDir },
    sunColor: { value: v().setFromColor(sun.color).multiplyScalar(sunlight) },
    lampPos: { value: pad(lamps.map((l) => { const p = v().setFromMatrixPosition(l.matrixWorld); return new THREE.Vector4(p.x, p.y, p.z, l.distance) })) },
    lampDir: { value: pad(lamps.map((l) => {
      const d = l.isSpotLight ? v().setFromMatrixPosition(l.target.matrixWorld).sub(v().setFromMatrixPosition(l.matrixWorld)).normalize() : v()
      return new THREE.Vector4(d.x, d.y, d.z, l.decay)
    })) },
    lampColor: { value: pad(lamps.map((l) => new THREE.Vector4(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity, 0))) },
    lampCone: { value: pad(lamps.map(cone)) },
    lampCount: { value: lamps.length },
    window: { value: new THREE.Vector4(WINDOW.x0, WINDOW.y0, WINDOW.x1, WINDOW.y1) },
    windowShare: { value: windowShare },
    front: { value: new THREE.Vector4(front.x0, front.y0, front.x1, front.y1) },
    frontRadiance: { value: v().fromArray(front.radiance) },
    stripFrom: { value: ends(-1) },
    stripTo: { value: ends(1) },
    stripPower: { value: Array.from({ length: 8 }, (_, i) => v().fromArray(strips[i]?.userData.strip.power ?? [0, 0, 0])) },
    stripCount: { value: strips.length },
    seed: { value: 0 },
    steps: { value: 30 },
    per: { value: 1 },
  }
  console.info('[bake] sun', sunlight, 'sky scale', uniforms.skyScale.value.toFixed(3), 'lamps', lamps.length, 'strips', strips.length)

  const previous = gl.getRenderTarget()
  const clear = gl.autoClear
  const run = async (quad, target, passes, tick) => {
    for (let i = 0; i < passes; i++) {
      quad.material.uniforms.seed.value = i * 101 + 17
      gl.autoClear = i === 0
      if (i === 0) gl.setClearColor(0, 0)
      gl.setRenderTarget(target)
      quad.render(gl)
      gl.setRenderTarget(previous)
      gl.autoClear = clear
      if (i % tick === 0) {
        gl.getContext().finish()
        await breathe()
      }
    }
  }
  const float = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }

  // ---- volume ----
  const [nx, ny, nz] = GRID.res
  const cells = nx * ny * nz
  const probes = new THREE.WebGLRenderTarget(nx * ny, nz, { ...float, count: 3 })
  const PER = 32
  const volumePasses = Math.ceil(96 * spp)
  const volume = tracer(`${TRACE}
    layout(location = 0) out vec4 oR; layout(location = 1) out vec4 oG; layout(location = 2) out vec4 oB;
    void main() {
      ivec2 px = ivec2(gl_FragCoord.xy);
      start(uvec2(px));
      vec3 cell = vec3(px.x % ${nx}, px.x / ${nx}, px.y) / vec3(${nx - 1}.0, ${ny - 1}.0, ${nz - 1}.0);
      vec3 p = mix(vec3(${GRID.min.join(',')}), vec3(${GRID.max.join(',')}), cell);
      vec4 r = vec4(0.0), g = vec4(0.0), b = vec4(0.0);
      for (int i = 0; i < per; i++) {
        float inside; vec3 d = uniformly(), od, L, O;
        trace(p, d, L, O, od, inside);
        O /= 4.0 * PI;
        vec4 w = vec4(1.0, 2.0 * d), ow = vec4(1.0, 2.0 * od);
        r += L.r * w + O.r * ow; g += L.g * w + O.g * ow; b += L.b * w + O.b * ow;
      }
      oR = r * PI; oG = g * PI; oB = b * PI;
    }`, uniforms)
  volume.material.uniforms.per.value = PER
  await run(volume, probes, volumePasses, 4)
  const buried = new THREE.WebGLRenderTarget(nx * ny, nz, float)
  const test = tracer(`${TRACE}
    out vec4 o;
    void main() {
      ivec2 px = ivec2(gl_FragCoord.xy);
      start(uvec2(px));
      vec3 cell = vec3(px.x % ${nx}, px.x / ${nx}, px.y) / vec3(${nx - 1}.0, ${ny - 1}.0, ${nz - 1}.0);
      vec3 p = mix(vec3(${GRID.min.join(',')}), vec3(${GRID.max.join(',')}), cell);
      float n = 0.0;
      for (int i = 0; i < per; i++) {
        uvec4 f; vec3 fn, bary; float side, t;
        if (bvhIntersectFirstHit(bvh, p, uniformly(), f, fn, bary, side, t) && side < 0.0 && t < 1.2) n += 1.0;
      }
      o = vec4(n / float(per));
    }`, uniforms)
  test.material.uniforms.per.value = 128
  await run(test, buried, 1, 1)
  const read = (target, w, h, i = 0) => {
    const out = new Float32Array(w * h * 4)
    const ctx = gl.getContext()
    gl.setRenderTarget(target)
    ctx.readBuffer(ctx.COLOR_ATTACHMENT0 + i)
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.FLOAT, out)
    ctx.readBuffer(ctx.COLOR_ATTACHMENT0)
    gl.setRenderTarget(previous)
    return out
  }
  const bad = read(buried, nx * ny, nz)
  const channels = [0, 1, 2].map((i) => read(probes, nx * ny, nz, i))
  const total = volumePasses * PER
  const at = (x, y, z) => (z * nx * ny + y * nx + x) * 4
  let hole = Array.from({ length: cells }, (_, i) => bad[i * 4] > 0.3)
  console.info('[bake] volume', Math.round(performance.now() - began), 'ms;', hole.filter(Boolean).length, 'of', cells, 'cells inside furniture')
  // Cells inside furniture borrow from their open neighbours.
  for (let pass = 0; pass < 6 && hole.some(Boolean); pass++) {
    const next = hole.slice()
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = at(x, y, z) / 4
      if (!hole[i]) continue
      const sum = channels.map(() => [0, 0, 0, 0])
      let n = 0
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const [X, Y, Z] = [x + dx, y + dy, z + dz]
        if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz || hole[at(X, Y, Z) / 4]) continue
        n++
        channels.forEach((c, k) => { for (let j = 0; j < 4; j++) sum[k][j] += c[at(X, Y, Z) + j] })
      }
      if (!n) continue
      channels.forEach((c, k) => { for (let j = 0; j < 4; j++) c[i * 4 + j] = sum[k][j] / n })
      next[i] = false
    }
    hole = next
  }
  let top = 0
  for (const c of channels) for (let i = 0; i < cells; i++) top = Math.max(top, c[i * 4] / total)
  const ceiling = Math.min(top, limit) // right beside a tube: let it burn out rather than starve the dark corners of steps
  // 8 bits each: the mean with a square-root curve, the direction relative to twice the mean
  const bytes = new Uint8Array(cells * 12)
  channels.forEach((c, k) => {
    for (let i = 0; i < cells; i++) {
      const mean = c[i * 4] / total
      const o = (k * cells + i) * 4
      bytes[o] = Math.round(255 * Math.sqrt(Math.min(1, mean / ceiling)))
      for (let j = 1; j < 4; j++) bytes[o + j] = Math.round(127.5 + 127 * THREE.MathUtils.clamp(c[i * 4 + j] / total / Math.max(2 * mean, 1e-6), -1, 1))
    }
  })

  // ---- flat maps ----
  const planes = receivers(scene, tops)
  const atlas = new THREE.WebGLRenderTarget(ATLAS, ATLAS, float)
  const flatPasses = Math.ceil(160 * spp)
  const FLAT = 4
  const flat = tracer(`${TRACE}
    #define COUNT ${planes.length}
    uniform vec4 rects[COUNT]; uniform vec3 corner[COUNT], edgeU[COUNT], edgeV[COUNT], facing[COUNT];
    out vec4 o;
    void main() {
      vec2 px = gl_FragCoord.xy;
      start(uvec2(px) + 4096u);
      for (int k = 0; k < COUNT; k++) {
        vec4 r = rects[k];
        if (px.x < r.x || px.y < r.y || px.x > r.x + r.z || px.y > r.y + r.w) continue;
        vec3 sum = vec3(0.0); float buried = 0.0;
        for (int i = 0; i < per; i++) {
          vec2 uv = clamp((px - r.xy - 1.0 + vec2(rand(), rand()) - 0.5) / (r.zw - 2.0), 0.001, 0.999);
          vec3 n = facing[k], p = corner[k] + edgeU[k] * uv.x + edgeV[k] * uv.y, d;
          float inside; vec3 L, O;
          trace(p, around(n), L, O, d, inside);
          sum += L * PI + O * max(dot(n, d), 0.0);
          buried += inside;
        }
        o = vec4(sum, buried);
        return;
      }
      o = vec4(0.0);
    }`, {
    ...uniforms,
    rects: { value: planes.map((p) => new THREE.Vector4(...p.rect)) },
    corner: { value: planes.map((p) => v().fromArray(p.at).addScaledVector(v().fromArray(p.n), p.lift ?? OFFSET)) },
    edgeU: { value: planes.map((p) => v().fromArray(p.u)) },
    edgeV: { value: planes.map((p) => v().fromArray(p.v)) },
    facing: { value: planes.map((p) => v().fromArray(p.n)) },
  })
  flat.material.uniforms.per.value = FLAT
  await run(flat, atlas, flatPasses, 1)
  const raw = read(atlas, ATLAS, ATLAS)
  const count = flatPasses * FLAT
  const map = new Float32Array(ATLAS * ATLAS * 3)
  const ok = new Uint8Array(ATLAS * ATLAS)
  for (let i = 0; i < ok.length; i++) {
    ok[i] = raw[i * 4 + 3] / count < 0.35 ? 1 : 0
    for (let j = 0; j < 3; j++) map[i * 3 + j] = raw[i * 4 + j] / count
  }
  let high = 0
  for (const { rect: [x0, y0, w, h] } of planes) {
    const idx = (x, y) => y * ATLAS + x
    // spread light into texels covered by furniture, then smooth the sampling noise
    for (let pass = 0; pass < 24; pass++) {
      const add = []
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        if (ok[idx(x, y)]) continue
        const s = [0, 0, 0]; let n = 0
        for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
          const X = x + dx, Y = y + dy
          if (X < x0 || Y < y0 || X >= x0 + w || Y >= y0 + h || !ok[idx(X, Y)]) continue
          n++
          for (let j = 0; j < 3; j++) s[j] += map[idx(X, Y) * 3 + j]
        }
        if (n) add.push([idx(x, y), s.map((q) => q / n)])
      }
      if (!add.length) break
      for (const [i, s] of add) { ok[i] = 1; map.set(s, i * 3) }
    }
    for (let pass = 0; pass < 2; pass++) {
      const src = map.slice()
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const c = src[idx(x, y) * 3 + 1]
        const s = [0, 0, 0]; let W = 0
        for (let dy = -2; dy < 3; dy++) for (let dx = -2; dx < 3; dx++) {
          const X = x + dx, Y = y + dy
          if (X < x0 || Y < y0 || X >= x0 + w || Y >= y0 + h) continue
          const g = src[idx(X, Y) * 3 + 1]
          const k = Math.exp(-(dx * dx + dy * dy) / 2.6) * Math.exp(-(((g - c) / (0.12 * (g + c) + 1e-4)) ** 2))
          W += k
          for (let j = 0; j < 3; j++) s[j] += k * src[idx(X, Y) * 3 + j]
        }
        for (let j = 0; j < 3; j++) { map[idx(x, y) * 3 + j] = s[j] / W; high = Math.max(high, s[j] / W) }
      }
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = ATLAS
  const g = canvas.getContext('2d')
  const image = g.createImageData(ATLAS, ATLAS)
  const range = Math.min(high, limit)
  for (let i = 0; i < ok.length; i++) {
    const y = ATLAS - 1 - Math.floor(i / ATLAS), o = (y * ATLAS + (i % ATLAS)) * 4
    for (let j = 0; j < 3; j++) {
      const x = Math.min(1, map[i * 3 + j] / range)
      image.data[o + j] = 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055) + Math.random()
    }
    image.data[o + 3] = 255
  }
  g.putImageData(image, 0, 0)
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.94))
  await save(`${file}.webp`, blob)
  await save(`${file}.bin`, bytes)
  await save(`${file}.json`, JSON.stringify({
    grid: GRID, top: ceiling, range, size: ATLAS,
    planes: planes.map(({ name, at, u, v: ev, n, rect }) => ({ name, at, u, v: ev, n, rect })),
  }, null, 1))
  const mean = (p) => { const [x0, y0, w, h] = p.rect; let s = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) s += map[(y * ATLAS + x) * 3 + 1]; return (s / w / h).toFixed(3) }
  const report = `[bake] done in ${Math.round((performance.now() - began) / 1000)} s; brightest cell ${top.toFixed(2)}, brightest texel ${high.toFixed(2)}; mean ${planes.map((p) => `${p.name} ${mean(p)}`).join(', ')}`
  console.info(report)
  for (const q of [volume, test, flat]) { q.material.dispose(); q.dispose() }
  for (const t of [probes, buried, atlas]) t.dispose()
  return report
}
