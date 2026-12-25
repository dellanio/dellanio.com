import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { LINE, SPEED, approach, crossing, heading, stride } from './walk'
import { STOPS, aim } from './stops'

// Where the visitor stands: on the other bank, where the drawing of the row ends,
// or on the line along the street. The view is `fov` degrees high; upright
// screens keep `span`, its width.
const BANK = { x: -1, y: 1.9, z: 143.4, pitch: 0.0467, fov: 19, span: 24 } // also in dawn/dawn.js and bake/desenho.py
const WALK = { y: LINE.eye, z: LINE.z, horizon: 0.42, fov: 44, span: 50 } // horizon: how far under the middle, as a share of half the screen
const OVER = 5.5 // seconds to cross the river
const LEAN = 0.3 // how far the head turns to where one walks
const PER_PIXEL = 0.012 // metres walked for a pixel of the wheel
const KEYS = { ArrowRight: ['side', 1], ArrowLeft: ['side', -1], ArrowUp: ['ahead', 1], ArrowDown: ['ahead', -1], KeyD: ['side', 1], KeyA: ['side', -1], KeyW: ['ahead', 1], KeyS: ['ahead', -1] }

const slopeOf = ({ fov, span }, aspect) => {
  const tan = (degrees) => Math.tan(THREE.MathUtils.degToRad(degrees / 2))
  return Math.min(tan(78), Math.max(tan(fov), tan(span) / aspect))
}
const pitchOf = (p, aspect) => p.pitch ?? Math.atan(p.horizon * slopeOf(p, aspect))
const busy = () => !!document.querySelector('dialog[open]')
const near = (angle, to) => angle + ((to - angle) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI // the same direction, the short way round

// `visit` is handed the ways to move: hold(...), roll(...), cross(), go(id)
// to one of the stories, closed(id) once its panel is, and home() to the houses
// from the line in front of the school, which go(id, true) leads to.
// `onPlace` hears 'bank', 'river' or 'street'; `onEnd` which end of the line one
// is at; `onLine` along which line one walks; `onWalk` that one has moved; `fade(then)` darkens the screen for a moment.
export function Visitor({ visit, start, onPlace, onEnd, onWalk, onLine, fade }) {
  const { camera, gl, size } = useThree()
  const aspect = size.width / size.height
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const s = useRef(null)
  s.current ??= {
    place: start, t: 0, from: null, to: null, pushes: new Map(), line: LINE, walk: { x: LINE.start, v: 0, roll: 0, end: 0 }, lean: 0,
    turn: 0, wantTurn: 0, pitch: pitchOf(start === 'bank' ? BANK : WALK, aspect), aspect,
  }
  s.current.wantPitch ??= s.current.pitch
  s.current.aspect = aspect
  s.current.size = size

  const moves = useMemo(() => {
    const me = s.current
    const arrive = (place) => {
      const at = place === 'bank' ? BANK : WALK
      const pitch = pitchOf(at, me.aspect)
      Object.assign(me, { place, turn: 0, wantTurn: 0, pitch, wantPitch: pitch, lean: 0 })
      Object.assign(me.walk, { v: 0, roll: 0 })
      me.stop = null
      onPlace(place)
    }
    // where a story is heard: the school's down the street from the houses, or in front of it
    const spot = (id, far) => {
      const stop = STOPS.find((one) => one.id === id)
      return far && stop.there ? stop.there : { line: LINE, ...stop }
    }
    const other = () => (me.goal = me.place === 'bank' ? 'street' : 'bank')
    return {
      arrive,
      cross() {
        if (me.place === 'river' || me.line !== LINE) return
        me.pushes.clear()
        const goal = other()
        if (still) return fade(() => arrive(goal))
        const { x } = me.walk
        me.t = 0
        me.from = me.place === 'bank' ? { ...BANK, yaw: me.turn, pitch: me.pitch } : { ...WALK, x, yaw: me.turn + me.lean, pitch: me.pitch }
        me.to = goal === 'bank' ? { ...BANK, yaw: 0 } : { ...WALK, x, yaw: 0, pitch: pitchOf(WALK, me.aspect) }
        me.place = 'river'
        onPlace('river')
      },
      skip() {
        if (me.place !== 'river' || me.skipped) return
        me.skipped = true
        fade(() => { me.skipped = false; if (me.place === 'river') arrive(me.goal) })
      },
      // Which way it is stays as it was when pressed, also if one turns meanwhile.
      hold(source, kind, sign, on) {
        me.pushes.delete(source)
        if (!on) return
        if (me.place === 'bank') return moves.cross()
        if (me.place !== 'street') return
        me.stop = null
        me.pushes.set(source, heading(kind, sign, me.turn))
        onWalk()
      },
      go(id, far = me.line !== LINE) {
        if (me.place !== 'street') return
        const stop = spot(id, far), { turn, pitch } = aim(stop, slopeOf(WALK, me.aspect), me.size.width, me.size.height)
        me.pushes.clear()
        const look = () => { me.wantTurn = near(me.turn, turn); me.wantPitch = pitch }
        if (!still && stop.line === me.line) { me.stop = stop; look() }
        else moves.stand(stop, look)
      },
      // Somewhere else at once, while the screen is dark.
      stand({ line, x }, look) {
        fade(() => {
          Object.assign(me, { stop: null, lean: 0, walk: { x, v: 0, roll: 0, end: 0 } })
          onEnd(0)
          if (line !== me.line) onLine(me.line = line)
          look()
          me.turn = me.wantTurn
          me.pitch = me.wantPitch
        })
      },
      home() {
        const pitch = pitchOf(WALK, me.aspect)
        moves.stand({ line: LINE, x: LINE.start }, () => { me.wantTurn = 0; me.wantPitch = pitch })
      },
      // The panel is gone: the middle of the screen is free again.
      closed(id) {
        if (me.place !== 'street' || me.pushes.size) return
        const { turn, pitch } = aim(spot(id, me.line !== LINE), 0, 0, 0, false)
        if (Math.abs(near(me.wantTurn, turn) - me.wantTurn) > 0.4) return // looking elsewhere by now
        me.wantTurn = near(me.turn, turn)
        me.wantPitch = pitch
      },
      roll(kind, sign, metres) {
        if (me.place !== 'street') return
        me.stop = null
        me.walk.roll = THREE.MathUtils.clamp(me.walk.roll + heading(kind, sign, me.turn) * metres, -9, 9)
        onWalk()
      },
    }
  }, [still, fade, onPlace, onWalk, onEnd, onLine])
  useEffect(() => {
    visit.current = moves
    if (import.meta.env.DEV) window.__visit = s.current
  }, [visit, moves])

  useEffect(() => {
    camera.rotation.order = 'YXZ'
    const me = s.current, el = gl.domElement
    let last = null
    const down = (e) => {
      if (me.place === 'river') return moves.skip()
      last = [e.clientX, e.clientY]
      el.setPointerCapture(e.pointerId)
    }
    const move = (e) => {
      if (!last) return
      const scale = THREE.MathUtils.degToRad(camera.fov) / el.clientHeight
      const bank = me.place === 'bank'
      me.wantTurn -= (e.clientX - last[0]) * scale
      if (bank) me.wantTurn = THREE.MathUtils.clamp(me.wantTurn, -0.35, 0.35)
      me.wantPitch = THREE.MathUtils.clamp(me.wantPitch + (e.clientY - last[1]) * scale, -0.6, bank ? 0.7 : 0.95)
      last = [e.clientX, e.clientY]
    }
    const up = () => { last = null }
    const wheel = (e) => {
      e.preventDefault()
      if (e.ctrlKey || busy()) return
      const across = Math.abs(e.deltaX) > Math.abs(e.deltaY), d = across ? e.deltaX : e.deltaY
      const pixels = Math.abs(d) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1)
      if (me.place === 'bank') { if (!across && d > 0 && pixels > 15) moves.cross() }
      else moves.roll(across ? 'side' : 'ahead', Math.sign(d), pixels * PER_PIXEL)
    }
    const key = (e) => {
      if (busy() || e.ctrlKey || e.metaKey || e.altKey) return
      const way = KEYS[e.code]
      if (!way) return
      e.preventDefault()
      if (e.repeat) return
      if (me.place === 'river') moves.skip()
      else moves.hold(e.code, ...way, true)
    }
    const keyUp = (e) => me.pushes.delete(e.code)
    const letGo = () => { me.pushes.clear(); last = null } // nobody hears the key come up from another tab
    const events = [[el, 'pointerdown', down], [el, 'pointermove', move], [el, 'pointerup', up], [el, 'pointercancel', up], [el, 'wheel', wheel, { passive: false }],
      [window, 'keydown', key], [window, 'keyup', keyUp], [window, 'blur', letGo], [document, 'visibilitychange', letGo]]
    for (const [on, ...rest] of events) on.addEventListener(...rest)
    return () => { for (const [on, ...rest] of events) on.removeEventListener(...rest) }
  }, [gl, camera, moves])

  useFrame((_, delta) => {
    const me = s.current, dt = Math.min(delta, 0.1)
    let at
    if (me.place === 'river') {
      me.t = Math.min(1, me.t + dt / OVER)
      const place = (p) => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, slope: slopeOf(p, aspect) })
      at = crossing(me.t, place(me.from), place(me.to))
      if (me.t === 1 && !me.skipped) moves.arrive(me.goal)
    } else {
      const k = 1 - Math.exp(-dt * (me.stop ? 2.6 : 9))
      me.turn += (me.wantTurn - me.turn) * k
      me.pitch += (me.wantPitch - me.pitch) * k
      if (me.place === 'bank') at = { ...BANK, yaw: me.turn, pitch: me.pitch, slope: slopeOf(BANK, aspect) }
      else {
        const { x, end } = me.walk
        me.walk = me.stop ? { x: approach(x, me.stop.x, dt), v: 0, roll: 0, end: 0 } : stride(me.walk, [...me.pushes.values()].at(-1) ?? 0, dt, me.line)
        if (me.stop?.x === me.walk.x && Math.abs(me.wantTurn - me.turn) < 0.01) me.stop = null
        if (me.walk.end !== end) onEnd(me.walk.end)
        const pace = dt ? THREE.MathUtils.clamp((me.walk.x - x) / dt / SPEED, -1, 1) : 0
        me.lean += ((still || me.stop ? 0 : LEAN * pace * Math.cos(me.turn)) - me.lean) * (1 - Math.exp(-dt * 2))
        at = { ...WALK, y: me.line.eye, z: me.line.z, x: me.walk.x, yaw: me.turn + me.lean, pitch: me.pitch, slope: slopeOf(WALK, aspect) }
      }
    }
    camera.position.set(at.x, at.y, at.z)
    camera.rotation.set(at.pitch, -at.yaw, 0)
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(at.slope))
    if (Math.abs(camera.fov - fov) > 1e-4) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
  })
  return null
}
