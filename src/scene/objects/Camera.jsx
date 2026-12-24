import React from 'react'
import * as THREE from 'three'
import { Contact } from './StudioComputer'
import { canvasMap, knurled, level, outline, pebble, plate, rubber, strip, turned } from './sideboardFinish'

// A rangefinder camera from the film days, in millimetres: +z looks out of the
// lens and x runs to the viewer's right. Parts with one finish share a material,
// so the sideboard's Merge draws each finish once.
const TOP = 66 // height of the top plate
const FRONT = 16.5
const LENS = [2, 33]

const grain = pebble()
// Pressed metal is flat: its faint grain replaces the unevenness that shading.js gives plain surfaces.
const metal = (color, roughness) => {
  const m = new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness: roughness / 0.78, normalMap: grain, normalScale: new THREE.Vector2(0.025, 0.025) })
  m.defines.OFFICE_RELIEF = ''
  return m
}
const chrome = metal('#cdcecf', 0.36)
const polished = metal('#dadbdc', 0.17)
const enamel = new THREE.MeshStandardMaterial({ color: '#141416', metalness: 0.35, roughness: 0.42 })
const leather = new THREE.MeshStandardMaterial({ color: '#1d1c1c', normalMap: grain, roughness: 0.82 })
const pane = new THREE.MeshPhysicalMaterial({ color: '#0a0d14', normalMap: level, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 })
const frosted = new THREE.MeshStandardMaterial({ color: '#cfd0c6', roughness: 0.38 })
leather.defines.OFFICE_RELIEF = ''

const hide = canvasMap(64, 256, (g) => {
  g.fillStyle = '#7d4a2a'
  g.fillRect(0, 0, 64, 256)
  let seed = 91
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 900; i++) {
    g.fillStyle = i % 2 ? '#3a1d0c16' : '#c98a5a18'
    g.fillRect(random() * 64, random() * 256, 1 + random() * 3, 3 + random() * 22)
  }
  const edge = g.createLinearGradient(0, 0, 64, 0)
  for (const [at, a] of [[0, 0.6], [0.09, 0.08], [0.5, 0], [0.91, 0.08], [1, 0.6]]) edge.addColorStop(at, `rgba(34,15,6,${a})`)
  g.fillStyle = edge
  g.fillRect(0, 0, 64, 256)
  g.strokeStyle = '#e2c79c'
  g.lineWidth = 2.4
  g.lineCap = 'round'
  for (const x of [10, 54]) for (let y = 8; y < 256; y += 16) {
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8.5); g.stroke()
  }
})
hide.wrapS = hide.wrapT = THREE.RepeatWrapping
hide.repeat.y = 0.25
const tan = new THREE.MeshStandardMaterial({ map: hide, normalMap: grain, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.8 })
tan.defines.OFFICE_RELIEF = ''

// ---- engraving ----
const FACE = '"Space Grotesk", "Segoe UI", sans-serif'
// numbers round a dial, read from outside
const dialFace = (marks) => (g) => {
  g.fillStyle = '#b9b9b6'
  g.fillRect(0, 0, 256, 256)
  for (let r = 6; r < 128; r += 3) {
    g.strokeStyle = r % 2 ? '#ffffff30' : '#0000001c'
    g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke()
  }
  g.translate(128, 128)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `700 ${marks.length > 8 ? 19 : 27}px ${FACE}`
  marks.forEach((mark, i) => {
    g.save()
    g.rotate((i / marks.length) * Math.PI * 2)
    g.fillStyle = mark === 'A' ? '#b3261e' : '#1b1b1c'
    g.fillText(mark, 0, -99)
    g.restore()
  })
}
const speeds = dialFace(['A', '1000', '500', '250', '125', '60', '30', '15', '8', '4', '2', 'B'])
const stops = dialFace(['0', '1', '2', '3', '-3', '-2', '-1'])
const bezel = (g) => {
  g.fillStyle = '#141416'
  g.fillRect(0, 0, 512, 512)
  g.translate(256, 256)
  g.fillStyle = '#dcdcd6'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `600 33px ${FACE}`
  const write = (text, from, step) => [...text].forEach((letter, i) => {
    g.save(); g.rotate(from + i * step); g.fillText(letter, 0, -214); g.restore()
  })
  write('RECIFE  1:2 / 35', -0.86, 0.115)
  write('46  1537', Math.PI - 0.4, 0.115)
}
const apertures = (g) => {
  g.fillStyle = '#141416'
  g.fillRect(0, 0, 1024, 64)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `700 42px ${FACE}`
  for (const from of [0, 512]) ['2', '2.8', '4', '5.6', '8', '11', '16'].forEach((mark, i) => {
    g.fillStyle = mark === '8' ? '#e8a13a' : '#e4e4de'
    g.fillText(mark, from + 38 + i * 72, 34)
  })
}
// All of it on one sheet, so that the engraved parts are drawn together: x, y, width, height.
const SHEET = [1024, 576]
const at = { bezel: [0, 0, 512, 512], speeds: [512, 0, 256, 256], stops: [768, 0, 256, 256], apertures: [0, 512, 1024, 64] }
const engraved = new THREE.MeshStandardMaterial({
  map: canvasMap(...SHEET, (g) => {
    for (const [name, paint] of Object.entries({ bezel, speeds, stops, apertures })) {
      const [x, y, w, h] = at[name]
      g.save()
      g.translate(x, y)
      g.beginPath(); g.rect(0, 0, w, h); g.clip()
      paint(g)
      g.restore()
    }
  }),
  roughness: 0.42, metalness: 0.3,
})
function engrave(geometry, name) {
  const { uv } = geometry.attributes, [x, y, w, h] = at[name]
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / SHEET[0], 1 - (y + (1 - uv.getY(i)) * h) / SHEET[1])
  return geometry
}
const plaque = new THREE.MeshStandardMaterial({
  map: canvasMap(512, 128, (g) => {
    g.clearRect(0, 0, 512, 128)
    g.fillStyle = '#1c1c1d'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `700 84px ${FACE}`
    g.letterSpacing = '14px'
    g.fillText('RECIFE', 263, 68)
  }),
  transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2,
})
// Looking down the lens: the iris, the edges of the inner glasses and what the
// coatings throw back, magenta and green.
const optics = new THREE.MeshPhysicalMaterial({
  map: canvasMap(512, 512, (g) => {
    g.fillStyle = '#050507'
    g.fillRect(0, 0, 512, 512)
    g.translate(256, 256)
    for (const [r, light] of [[236, 0.13], [205, 0.07], [178, 0.16], [150, 0.06], [128, 0.12]]) {
      g.strokeStyle = `rgba(150,165,190,${light})`
      g.lineWidth = 5
      g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke()
    }
    const glow = (x, y, r, colour) => {
      const shade = g.createRadialGradient(x, y, 0, x, y, r)
      shade.addColorStop(0, colour)
      shade.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = shade
      g.beginPath(); g.arc(0, 0, 240, 0, 7); g.fill()
    }
    glow(-70, -90, 200, 'rgba(92,48,150,0.62)')
    glow(95, 105, 150, 'rgba(24,120,104,0.5)')
    glow(60, -40, 80, 'rgba(190,70,110,0.3)')
    g.fillStyle = '#0c0c0f'
    g.beginPath(); g.arc(0, 0, 100, 0, 7); g.fill()
    for (let i = 0; i < 9; i++) { // iris blades
      g.save(); g.rotate((i / 9) * Math.PI * 2)
      g.fillStyle = i % 2 ? '#17171b' : '#1f1f25'
      g.beginPath(); g.moveTo(99, 0); g.arc(0, 0, 99, 0, 0.7); g.lineTo(38, 40); g.lineTo(52, -4); g.fill()
      g.restore()
    }
    g.fillStyle = '#010102'
    g.beginPath()
    for (let i = 0; i < 9; i++) g.lineTo(Math.cos((i / 9) * 6.283) * 50, Math.sin((i / 9) * 6.283) * 50)
    g.fill()
    glow(-34, -46, 60, 'rgba(120,90,220,0.35)')
  }),
  normalMap: level, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.015,
})

// ---- body ----
// Lay the leather round the body without stretching it at the round ends.
function wrapped(geometry, half, r, tile) {
  const { position, uv } = geometry.attributes
  const flat = half - r, turn = Math.PI * r
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i)
    let u = z > 0 ? x : 2 * flat + turn - x
    if (Math.abs(x) > flat) u = x > 0 ? flat + r * (Math.PI / 2 - Math.atan2(z, x - flat)) : -flat - r * Math.abs(Math.atan2(x + flat, z))
    uv.setXY(i, u / tile, position.getY(i) / tile)
  }
  return geometry
}
const slab = (w, d, r, t, bevel) => plate(outline(w, d, r), t, bevel).rotateX(-Math.PI / 2)
const base = slab(128, 33, 15.5, 5, 0.9)
const middle = wrapped(slab(126.8, 31.8, 15, 46, 0.3), 63.4, 15, 21)
const cover = slab(128, 33, 15.5, 16, 1.3)
const hump = slab(46, 25, 7, 8, 1.6)
const grip = wrapped(plate(outline(13, 40, 5.5), 6, 1.6), 63.4, 15, 21)
const windowFrame = plate(outline(20, 12, 2.4), 1.6, 0.5)
const windowPane = plate(outline(16.6, 8.8, 1.4), 1, 0.2)
const smallFrame = plate(outline(9, 7.4, 1.6), 1.4, 0.4)
const smallPane = plate(outline(6.6, 5, 0.9), 1, 0.2)
const lightFrame = plate(outline(13, 7.4, 1.6), 1.4, 0.4)
const lightPane = plate(outline(10.6, 5, 0.9), 1, 0.2)
const lever = plate(outline(6, 19, 2.9), 2.2, 0.7)
const pivot = turned([[0, 0], [4.6, 0], [4.6, 2.2], [4, 2.8], [2.6, 2.8], [2.3, 2.3], [0, 2.3]], 32)
const lamp = turned([[0, 0], [2.8, 0], [2.8, 1.2], [2.2, 1.6], [2, 1], [0, 1.5]], 24)

// ---- lens, from the mount out ----
const mount = turned([[24, 0], [30, 0], [30, 2], [29.2, 2.8], [26.6, 2.8], [26.6, 4]], 72)
const barrel = turned([
  [26.4, 2.4], [26.4, 7], [25.6, 7.6], [25.6, 15.4], [26.2, 16], [26.2, 21.6], [25.4, 22.2], [25.4, 30.6], [24.2, 31.4], [24.2, 33.6],
], 72)
const band = engrave(new THREE.CylinderGeometry(26.27, 26.27, 5, 72, 1, true).rotateX(Math.PI / 2).translate(0, 0, 18.8), 'apertures')
const trim = turned([[24, 31.2], [25, 31.4], [25, 32.6], [24, 32.8]], 72)
const nose = turned([[24.2, 33.4], [24.6, 34], [24.6, 37], [24.1, 37.6], [23.6, 37.6]], 72)
const face = new THREE.RingGeometry(16.6, 23.7, 72, 1).translate(0, 0, 37.6)
{ // the engraving is drawn flat, seen from the front
  const { position, uv } = face.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / 50 + 0.5, position.getY(i) / 50 + 0.5)
  engrave(face, 'bezel')
}
const funnel = turned([[16.7, 37.6], [16.4, 36.2], [15.7, 36.2], [15.7, 34.9], [15, 34.9], [15, 33.6], [14.3, 33.6], [14.3, 31.6]], 64, 0.3)
const ring = turned([[14.5, 31.4], [14.5, 32.5], [13.5, 32.1]], 64)
const DOME = 25
const dome = new THREE.SphereGeometry(DOME, 48, 12, 0, Math.PI * 2, 0, Math.asin(13.8 / DOME)).rotateX(Math.PI / 2)
  .translate(0, 0, 31.8 - DOME * Math.cos(Math.asin(13.8 / DOME)))
{
  const { position, uv } = dome.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / 28.4 + 0.5, position.getY(i) / 28.4 + 0.5)
}
const apertureGrip = knurled(27.6, 6.6, 84, 0.8)
const focusGrip = knurled(27, 7.4, 60, 1.1)

// ---- on top (these stand on the z axis and are turned up) ----
const upright = (geometry) => geometry.rotateX(-Math.PI / 2)
const speedDial = upright(knurled(9.6, 6, 48, 0.5))
const speedCap = upright(turned([[9.2, 6], [9.2, 6.5], [8.7, 7], [0, 7]], 48))
const speedFace = engrave(upright(new THREE.CircleGeometry(8.6, 48).translate(0, 0, 7.05)), 'speeds')
const stopDial = upright(knurled(7.3, 4.6, 40, 0.45))
const stopCap = upright(turned([[6.9, 4.6], [6.9, 5.1], [6.5, 5.5], [0, 5.5]], 40))
const stopFace = engrave(upright(new THREE.CircleGeometry(6.4, 40).translate(0, 0, 5.55)), 'stops')
const collar = upright(turned([[6.4, 0], [6.4, 1.6], [5.8, 2.2], [4.7, 2.2], [4.7, 0.8]], 40))
const button = upright(turned([[4.3, 0], [4.3, 3.9], [3.9, 4.5], [2.6, 4.1], [1.3, 3.8], [1.2, 3.2], [0, 3.2]], 40, 0.8))
const shoe = slab(20.5, 18.5, 1.2, 1.6, 0.4)
const rail = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [1.4, 0], [1.4, 2.6], [3.3, 2.6], [3.3, 3.5], [0, 3.5]].map((p) => new THREE.Vector2(...p))),
  { depth: 17.5, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelSegments: 1 }).translate(-10, 0, -8.75)
const eyelet = new THREE.TorusGeometry(2.6, 0.8, 8, 20)
const split = new THREE.TorusGeometry(4.6, 0.62, 8, 28)

// The strap leaves the right lug, curls on the counter and comes round the back.
const path = new THREE.CatmullRomCurve3([
  [70, 49, 0], [76, 37, 0], [84, 21, 1], [96, 8.5, 5], [112, 2.6, 13], [130, 1.1, 30], [135, 1.1, 54], [118, 1.1, 70], [96, 1.1, 62],
  [87, 1.1, 38], [86, 1.1, 10], [77, 1.1, -20], [48, 1.1, -42], [0, 1.1, -50], [-52, 1.1, -50], [-94, 1.1, -45], [-117, 1.1, -26], [-112, 3, -6], [-95, 13, 1], [-80, 32, 1], [-70, 49, 0],
].map((p) => new THREE.Vector3(...p)))
const UP = new THREE.Vector3(0, 1, 0)
const strap = strip(path, 9.5, 1.9, 260, (along) => new THREE.Vector3().crossVectors(UP, new THREE.Vector3(along.x, 0, along.z).normalize()))
const tab = plate(outline(10.5, 13, 3), 3.4, 0.7)

const solid = { castShadow: true, receiveShadow: true }
export function Camera({ scale = 0.00152, ...props }) {
  return (
    <group {...props} scale={scale}>
      <Contact width={122} depth={36} />
      <mesh geometry={base} material={chrome} position-y={2.5} {...solid} />
      <mesh geometry={middle} material={leather} position-y={27.6} {...solid} />
      <mesh geometry={cover} material={chrome} position-y={TOP - 8} {...solid} />
      <mesh geometry={hump} material={chrome} position={[36, TOP + 2.6, 0]} {...solid} />
      <mesh geometry={grip} material={leather} position={[-51, 27.5, FRONT + 0.6]} {...solid} />

      <group position={[0, TOP - 7.6, FRONT + 1.3]}>
        <mesh geometry={windowFrame} material={enamel} position={[44, 1.2, 0.2]} {...solid} />
        <mesh geometry={windowPane} material={pane} position={[44, 1.2, 0.7]} />
        <mesh geometry={lightFrame} material={enamel} position={[23, 1.6, 0.1]} {...solid} />
        <mesh geometry={lightPane} material={frosted} position={[23, 1.6, 0.5]} />
        <mesh geometry={smallFrame} material={enamel} position={[8, 1.6, 0.1]} {...solid} />
        <mesh geometry={smallPane} material={pane} position={[8, 1.6, 0.5]} />
        <mesh position={[-37, 0.4, 0.03]} material={plaque}><planeGeometry args={[27, 6.75]} /></mesh>
      </group>
      <mesh geometry={lamp} material={pane} position={[-34.5, 44, FRONT - 0.4]} />
      <mesh geometry={lever} material={chrome} position={[-34.5, 30, FRONT + 1.4]} {...solid} />
      <mesh geometry={pivot} material={polished} position={[-34.5, 36.5, FRONT + 0.6]} {...solid} />

      <group position={[...LENS, FRONT - 1]}>
        <mesh geometry={mount} material={polished} {...solid} />
        <mesh geometry={barrel} material={enamel} {...solid} />
        <mesh geometry={apertureGrip} material={chrome} position-z={8.4} {...solid} />
        <mesh geometry={band} material={engraved} receiveShadow />
        <mesh geometry={focusGrip} material={enamel} position-z={22.9} {...solid} />
        <mesh geometry={trim} material={polished} {...solid} />
        <mesh geometry={nose} material={enamel} {...solid} />
        <mesh geometry={face} material={engraved} receiveShadow />
        <mesh geometry={funnel} material={rubber} receiveShadow />
        <mesh geometry={ring} material={enamel} {...solid} />
        <mesh geometry={dome} material={optics} />
      </group>

      <group position-y={TOP}>
        <group position={[-29.5, 0, -3]} rotation-y={0.5}>
          <mesh geometry={speedDial} material={chrome} {...solid} />
          <mesh geometry={speedCap} material={chrome} {...solid} />
          <mesh geometry={speedFace} material={engraved} receiveShadow />
        </group>
        <group position={[-51.5, 0, -4]} rotation-y={-0.3}>
          <mesh geometry={stopDial} material={chrome} {...solid} />
          <mesh geometry={stopCap} material={chrome} {...solid} />
          <mesh geometry={stopFace} material={engraved} receiveShadow />
        </group>
        <mesh geometry={collar} material={polished} position={[-42.5, 0, 8]} {...solid} />
        <mesh geometry={button} material={polished} position={[-42.5, 0, 8]} {...solid} />
        <mesh geometry={shoe} material={enamel} position={[-3, 0.4, -1]} {...solid} />
        <mesh geometry={rail} material={chrome} position={[-3, 0.8, -1]} {...solid} />
        <mesh geometry={rail} material={chrome} position={[-3, 0.8, -1]} rotation-y={Math.PI} {...solid} />
      </group>

      {[-1, 1].map((side) => (
        <group key={side} position={[side * 64.6, 56, 0]}>
          <mesh geometry={eyelet} material={polished} {...solid} />
          <mesh geometry={split} material={polished} position={[side * 4.2, -3.4, 0]} rotation={[0, Math.PI / 2, 0]} {...solid} />
          <mesh geometry={tab} material={tan} position={[side * 6, -9.5, 0]} rotation={[0, Math.PI / 2, 0]} {...solid} />
        </group>
      ))}
      <mesh geometry={strap} material={tan} {...solid} />
    </group>
  )
}
