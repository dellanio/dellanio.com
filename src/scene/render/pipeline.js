import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import * as passes from './passes'
import { office } from './shading'
import { lookAt } from './rooms'

const HALF = {
  type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
}
const POINT = { ...HALF, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }
const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

function halton(i, base) {
  let f = 1, r = 0
  for (; i > 0; i = Math.floor(i / base)) {
    f /= base
    r += f * (i % base)
  }
  return r
}

// What each device tier runs. `pixels` caps the rendered resolution: above it
// the temporal pass rebuilds the full image from fewer samples per frame.
export const TIERS = {
  high: { temporal: true, occlusion: true, reflections: true, air: true, blur: true, glare: 6, pixels: 2.6e6 },
  medium: { temporal: true, occlusion: true, reflections: false, air: true, blur: true, glare: 5, pixels: 1.05e6 },
  low: { temporal: false, occlusion: false, reflections: false, air: false, blur: false, glare: 4, pixels: 1.3e6 },
}

const passMaterial = (name, uniforms) => new THREE.ShaderMaterial({
  name, uniforms, vertexShader, fragmentShader: passes[name], depthTest: false, depthWrite: false, toneMapped: false,
})

// Starts compiling the passes as soon as there is a canvas, while the models
// are still on their way. These copies are kept so that the programs stay.
let warmed
export function warmPasses(gl, tier) {
  warmed ??= (() => {
    const group = (names) => {
      const g = new THREE.Group()
      for (const name of names) g.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), passMaterial(name, {})))
      return g
    }
    const { temporal } = TIERS[tier]
    const inner = group(['glareDown', 'glareUp', 'adapt', ...(temporal ? ['cameraVelocity', 'occlusion', 'occlusionBlur', 'air', 'airLamp', 'airApply', 'temporal', 'motionTiles', 'motionBlur'] : [])])
    const camera = new THREE.OrthographicCamera()
    const target = new THREE.WebGLRenderTarget(1, 1, HALF)
    const shown = gl.compileAsync(group(['develop']), camera)
    gl.setRenderTarget(target)
    const rest = gl.compileAsync(inner, camera)
    gl.setRenderTarget(null)
    target.dispose()
    return Promise.all([shown, rest])
  })()
  return warmed
}

export class OfficePipeline {
  constructor(tier) {
    this.tier = TIERS[tier]
    this.quads = {}
    this.targets = {}
    this.frame = 0
    this.fresh = true
    this.size = new THREE.Vector2()
    this.viewProjection = new THREE.Matrix4()
    this.previous = new THREE.Matrix4()
    this.toWorld = new THREE.Matrix4()
    this.jittered = new THREE.Matrix4()
    this.movers = new Map()
    this.moverScene = new THREE.Scene()
    this.moverScene.matrixWorldAutoUpdate = false
    this.look = lookAt(0) // see rooms.js
  }

  quad(name, uniforms) {
    if (!this.quads[name]) {
      const all = Object.fromEntries(Object.keys(uniforms).map((k) => [k, { value: null }]))
      this.quads[name] = new FullScreenQuad(passMaterial(name, all))
    }
    const q = this.quads[name]
    for (const k in uniforms) q.material.uniforms[k].value = uniforms[k]
    return q
  }

  draw(gl, name, target, uniforms) {
    gl.setRenderTarget(target)
    this.quad(name, uniforms).render(gl)
  }

  resize(width, height) {
    if (this.size.x === width && this.size.y === height) return
    this.size.set(width, height)
    this.disposeTargets()
    const { tier, targets: t } = this
    const scale = Math.min(1, Math.sqrt(tier.pixels / (width * height)))
    const w = Math.max(2, Math.round(width * scale)), h = Math.max(2, Math.round(height * scale))
    this.inner = new THREE.Vector2(w, h)
    t.scene = new THREE.WebGLRenderTarget(w, h, { ...HALF, depthBuffer: true })
    t.scene.behindGlass = tier.temporal // glass may copy what is behind it (glass.js)
    if (tier.temporal) {
      t.scene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType)
      t.lit = new THREE.WebGLRenderTarget(w, h, POINT)
      t.velocity = new THREE.WebGLRenderTarget(w, h, { ...POINT, format: THREE.RGFormat })
      t.history = [0, 1].map(() => new THREE.WebGLRenderTarget(width, height, tier.reflections
        ? { ...HALF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter } : HALF))
      const hw = w >> 1, hh = h >> 1
      const rg = { ...HALF, format: THREE.RGFormat }
      t.occlusionRaw = new THREE.WebGLRenderTarget(hw, hh, { ...rg, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
      t.occlusion = new THREE.WebGLRenderTarget(hw, hh, rg)
      if (tier.air) t.air = new THREE.WebGLRenderTarget(hw, hh, POINT)
      if (tier.blur) {
        t.tiles = new THREE.WebGLRenderTarget(Math.ceil(w / 24), Math.ceil(h / 24), { ...POINT, format: THREE.RGFormat })
        t.blur = new THREE.WebGLRenderTarget(width, height, HALF)
      }
    }
    t.down = []
    t.up = []
    for (let i = 0, gw = width >> 1, gh = height >> 1; i < tier.glare && gw > 3 && gh > 3; i++, gw >>= 1, gh >>= 1) {
      t.down.push(new THREE.WebGLRenderTarget(gw, gh, HALF))
      t.up.push(new THREE.WebGLRenderTarget(gw, gh, HALF))
    }
    t.eye = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, POINT))
    this.fresh = true
  }

  disposeTargets() {
    for (const t of Object.values(this.targets)) for (const one of [t].flat()) { one.depthTexture?.dispose(); one.dispose() }
    this.targets = {}
    office.oScreenOn.value = office.oOcclusionOn.value = 0
  }

  // A cut (first frame, room switch) must not blend with what was there before.
  reset() {
    this.fresh = true
    office.oScreenOn.value = office.oOcclusionOn.value = 0
  }

  drawMovers(gl, scene, camera) {
    if (this.frame % 90 === 1 || this.fresh) {
      const seen = new Set()
      scene.traverse((o) => {
        if (o.userData.mover) o.traverse((m) => { if (m.isMesh && !m.material.transparent && !m.userData.still) seen.add(m) })
      })
      for (const [mesh, proxy] of this.movers) if (!seen.has(mesh)) { this.moverScene.remove(proxy); proxy.material.uniforms.bonesBefore.value?.dispose(); proxy.material.dispose(); this.movers.delete(mesh) }
      for (const mesh of seen) {
        if (this.movers.has(mesh)) continue
        const proxy = new (mesh.isSkinnedMesh ? THREE.SkinnedMesh : THREE.Mesh)(mesh.geometry, new THREE.ShaderMaterial({
          vertexShader: passes.moverVertex, fragmentShader: passes.moverFragment, side: THREE.DoubleSide, depthTest: false, depthWrite: false,
          uniforms: { current: { value: this.viewProjection }, previous: { value: this.previous }, before: { value: mesh.matrixWorld.clone() }, bonesBefore: { value: null }, tDepth: { value: null }, nearFar: { value: null } },
        }))
        if (mesh.isSkinnedMesh) {
          proxy.skeleton = mesh.skeleton
          proxy.bindMatrix = mesh.bindMatrix
          proxy.bindMatrixInverse = mesh.bindMatrixInverse
        }
        proxy.matrixAutoUpdate = false
        proxy.frustumCulled = false
        this.movers.set(mesh, proxy)
        this.moverScene.add(proxy)
      }
    }
    let any = false
    for (const [mesh, proxy] of this.movers) {
      let shown = true
      for (let o = mesh; o && shown; o = o.parent) shown = o.visible
      proxy.visible = shown
      if (!shown) continue
      any = true
      proxy.geometry = mesh.geometry
      proxy.matrixWorld.copy(mesh.matrixWorld)
      const u = proxy.material.uniforms
      u.tDepth.value = this.targets.scene.depthTexture
      u.nearFar.value = this.nearFar
      if (mesh.isSkinnedMesh && !u.bonesBefore.value) {
        const { data, width, height } = mesh.skeleton.boneTexture.image
        u.bonesBefore.value = new THREE.DataTexture(data.slice(), width, height, THREE.RGBAFormat, THREE.FloatType)
        u.bonesBefore.value.needsUpdate = true
      }
    }
    if (any) {
      gl.setRenderTarget(this.targets.velocity)
      gl.render(this.moverScene, camera)
      for (const [mesh, proxy] of this.movers) {
        const { before, bonesBefore } = proxy.material.uniforms
        before.value.copy(mesh.matrixWorld)
        if (!bonesBefore.value) continue
        bonesBefore.value.image.data.set(mesh.skeleton.boneTexture.image.data)
        bonesBefore.value.needsUpdate = true
      }
    }
  }

  render(gl, scene, camera, { delta, time, sun, sunLight, haze, lamp }) {
    gl.getDrawingBufferSize(this.size2 ??= new THREE.Vector2())
    this.resize(this.size2.x, this.size2.y)
    const { tier, targets: t, look, inner, size } = this
    const texel = (target) => new THREE.Vector2(1 / target.width, 1 / target.height)
    const autoClear = gl.autoClear
    const frame = (this.frame = (this.frame + 1) % 4096)
    this.nearFar = (this.nearFar ?? new THREE.Vector2()).set(camera.near, camera.far)
    const nearFar = this.nearFar
    camera.updateMatrixWorld()
    this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const projection = camera.projectionMatrix.clone()
    const jitter = new THREE.Vector2()
    if (tier.temporal) {
      const turns = Math.min(64, Math.round(16 * (size.x / inner.x) ** 2))
      jitter.set(halton((frame % turns) + 1, 2) - 0.5, halton((frame % turns) + 1, 3) - 0.5)
      camera.projectionMatrix.elements[8] -= (2 * jitter.x) / inner.x
      camera.projectionMatrix.elements[9] -= (2 * jitter.y) / inner.y
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      office.oFrame.value = frame % 64
    } else office.oFrame.value = 0

    gl.autoClear = true
    gl.setRenderTarget(t.scene)
    gl.render(scene, camera)
    this.info = { calls: gl.info.render.calls, triangles: gl.info.render.triangles }

    let shown = t.scene.texture
    if (tier.temporal) {
      const depth = t.scene.depthTexture
      this.toWorld.copy(this.viewProjection).invert()
      gl.autoClear = false
      if (this.fresh) this.previous.copy(this.viewProjection)
      this.draw(gl, 'cameraVelocity', t.velocity, {
        nearFar, tDepth: depth, jitter: jitter.clone().divide(inner), toWorld: this.toWorld, previous: this.previous,
      })
      this.drawMovers(gl, scene, camera)

      const P = projection.elements
      this.draw(gl, 'occlusion', t.occlusionRaw, {
        nearFar, tDepth: depth, texel: texel(t.occlusionRaw), slope: new THREE.Vector2(1 / P[0], 1 / P[5]),
        frame: frame % 64, reach: 0.55, pixelsPerMetre: 0.5 * t.occlusionRaw.height * P[5],
      })
      this.draw(gl, 'occlusionBlur', t.occlusion, { nearFar, tInput: t.occlusionRaw.texture, texel: texel(t.occlusionRaw) })

      const sunny = tier.air && sunLight?.shadow.map && sun.intensity > 0
      const lamplit = tier.air && !sunny && lamp?.intensity > 0 && office.oSpotAtlas.value.isRenderTargetTexture
      const air = sunny || lamplit
      if (air) this.jittered.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert()
      if (lamplit) {
        const at = new THREE.Vector3().setFromMatrixPosition(lamp.matrixWorld)
        this.draw(gl, 'airLamp', t.air, {
          nearFar, tDepth: depth, tLamp: office.oSpotAtlas.value, toWorld: this.jittered, lampMatrix: lamp.shadow.matrix,
          eye: camera.getWorldPosition(new THREE.Vector3()), lampPos: at, haze,
          lampDir: new THREE.Vector3().setFromMatrixPosition(lamp.target.matrixWorld).sub(at).normalize(),
          lampColor: new THREE.Vector3().setFromColor(lamp.color).multiplyScalar(lamp.intensity),
          lampCone: new THREE.Vector4(Math.cos(lamp.angle), Math.cos(lamp.angle * (1 - lamp.penumbra)), lamp.distance, 2.7),
          frame: frame % 64, density: look.density, time,
        })
      } else if (sunny) {
        this.draw(gl, 'air', t.air, {
          nearFar, tDepth: depth, tSun: sunLight.shadow.map.texture, toWorld: this.jittered, sunMatrix: sunLight.shadow.matrix,
          eye: camera.getWorldPosition(new THREE.Vector3()), sunDir: sun.direction, sunColor: sun.color, haze,
          frame: frame % 64, density: look.density, time,
        })
      }
      this.draw(gl, 'airApply', t.lit, {
        nearFar, tScene: t.scene.texture, tDepth: depth, tAir: air ? t.air.texture : null,
        airTexel: t.air ? texel(t.air) : new THREE.Vector2(1, 1), airOn: air ? 1 : 0,
      })

      const [old, now] = frame % 2 ? t.history : [t.history[1], t.history[0]]
      this.draw(gl, 'temporal', now, {
        nearFar, tInput: t.lit.texture, tVelocity: t.velocity.texture, tHistory: old.texture,
        inSize: inner, outSize: size, jitter, fresh: this.fresh ? 1 : 0, exposure: look.exposure,
      })
      shown = now.texture
      // the next frame's reflections and occlusion read these
      office.oScreen.value = now.texture
      office.oOcclusion.value = t.occlusion.texture
      office.oPrevViewProjection.value.copy(this.viewProjection)
      office.oScreenOn.value = tier.reflections ? 1 : 0
      office.oOcclusionOn.value = tier.occlusion ? 1 : 0

      if (tier.blur && !this.fresh && delta < 0.1) {
        this.draw(gl, 'motionTiles', t.tiles, { nearFar, tVelocity: t.velocity.texture, tile: texel(t.tiles) })
        this.draw(gl, 'motionBlur', t.blur, {
          nearFar, tInput: shown, tVelocity: t.velocity.texture, tTiles: t.tiles.texture, outSize: size,
          // a 180 degree shutter at 60 fps, whatever the real frame rate
          shutter: look.shutter * Math.min(2, 1 / 60 / Math.max(delta, 1e-3)), frame: frame % 64,
        })
        shown = t.blur.texture
      }
      this.previous.copy(this.viewProjection)
    }
    camera.projectionMatrix.copy(projection)
    camera.projectionMatrixInverse.copy(projection).invert()

    gl.autoClear = false
    let input = shown, inputTexel = tier.temporal ? texel({ width: size.x, height: size.y }) : texel(t.scene)
    t.down.forEach((target, i) => {
      this.draw(gl, 'glareDown', target, { nearFar, tInput: input, texel: inputTexel, first: i === 0 ? 1 : 0 })
      input = target.texture
      inputTexel = texel(target)
    })
    const [was, eye] = frame % 2 ? t.eye : [t.eye[1], t.eye[0]]
    this.draw(gl, 'adapt', eye, {
      nearFar, tInput: t.down.at(-1).texture, tBefore: was.texture, key: look.key, range: look.range,
      rate: this.fresh ? 0 : Math.exp(-Math.min(delta, 0.1) * 2.2),
    })
    for (let i = t.down.length - 2; i >= 0; i--) {
      this.draw(gl, 'glareUp', t.up[i], { nearFar, tInput: input, tSame: t.down[i].texture, texel: inputTexel, spread: 0.62 })
      input = t.up[i].texture
      inputTexel = texel(t.up[i])
    }
    this.draw(gl, 'develop', null, {
      nearFar, tInput: shown, tGlare: input, tEye: eye.texture, texel: tier.temporal ? new THREE.Vector2(1 / size.x, 1 / size.y) : texel(t.scene),
      exposure: look.exposure, balance: look.balance, contrast: look.contrast, saturation: look.saturation, glare: look.glare, vignette: look.vignette, grain: look.grain, sharpen: look.sharpen,
      frame, smoothEdges: tier.temporal ? 0 : 1, aspect: size.x / size.y,
    })
    gl.autoClear = autoClear
    this.fresh = false
  }

  dispose() {
    this.disposeTargets()
    for (const q of Object.values(this.quads)) { q.material.dispose(); q.dispose() }
    for (const { material } of this.movers.values()) { material.uniforms.bonesBefore.value?.dispose(); material.dispose() }
    this.movers.clear()
  }
}
