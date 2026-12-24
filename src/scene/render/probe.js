import * as THREE from 'three'
import { ROOM } from '../Room'
import { office } from './shading'
import { ROOMS } from './rooms'

// What a room's surfaces reflect: the room itself, captured in HDR from its
// middle once everything is in place. The set is open behind the camera, so
// that side is closed with a plain wall and the lights that would be there
// (rooms.js), the same ones that light the room in bake/bake.js.
export class RoomProbe {
  constructor(gl) {
    this.pmrem = new THREE.PMREMGenerator(gl)
    this.cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false })
    this.camera = new THREE.CubeCamera(0.12, 40, this.cube)
    this.shells = { day: this.buildShell(ROOMS.day.probe), night: this.buildShell(ROOMS.night.probe) }
    this.targets = { day: null, night: null }
  }

  buildShell({ wall, panes }) {
    const { left, right, height, half, front } = ROOM
    const g = new THREE.Group()
    const add = (w, h, x, y, z, ry, color) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), side: THREE.DoubleSide }))
      m.position.set(x, y, z)
      m.rotation.y = ry
      g.add(m)
    }
    add(right - left, height, (left + right) / 2, height / 2, front, Math.PI, wall)
    add(front - half, height, left, height / 2, (front + half) / 2, Math.PI / 2, wall)
    add(front - half, height, right, height / 2, (front + half) / 2, -Math.PI / 2, wall)
    for (const [x, y, w, h, light] of panes) add(w, h, x, y, front - 0.03, Math.PI, light)
    g.visible = false
    g.userData.noBake = true
    return g
  }

  // Leaves out what moves, and the pool table (noProbe): right under the camera,
  // its cloth would show green in every dark surface of the bar.
  capture(gl, scene, room) {
    const shell = this.shells[room]
    this.camera.position.copy(office.oProbePos.value)
    const hidden = []
    scene.traverseVisible((o) => {
      if (o.userData.noBake || o.userData.noProbe || o.userData.mover || o.isPoints) hidden.push(o)
    })
    for (const o of hidden) o.visible = false
    scene.add(shell)
    shell.visible = true
    const { oScreenOn, oOcclusionOn } = office
    const before = [oScreenOn.value, oOcclusionOn.value]
    oScreenOn.value = oOcclusionOn.value = 0
    const { autoClear, shadowMap } = gl
    const shadows = [shadowMap.autoUpdate, shadowMap.needsUpdate]
    gl.autoClear = true
    shadowMap.autoUpdate = shadowMap.needsUpdate = false // the shadows stay those of the whole room
    try {
      this.camera.update(gl, scene)
      this.targets[room] = this.pmrem.fromCubemap(this.cube.texture, this.targets[room])
    } finally {
      gl.autoClear = autoClear
      ;[shadowMap.autoUpdate, shadowMap.needsUpdate] = shadows
      shell.visible = false
      scene.remove(shell)
      for (const o of hidden) o.visible = true
      ;[oScreenOn.value, oOcclusionOn.value] = before
    }
    return this.targets[room].texture
  }

  dispose() {
    this.pmrem.dispose()
    this.cube.dispose()
    for (const target of Object.values(this.targets)) target?.dispose()
    for (const shell of Object.values(this.shells)) shell.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
  }
}
