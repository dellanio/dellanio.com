import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { LINE, SPEED, crossing, heading, stride } from './walk'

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

// `visit` is handed the ways to move: hold(sign, on), step(sign), cross().
// `onPlace` hears 'bank', 'river' or 'street'; `onEnd` which end of the line one
// is at; `onWalk` that one has moved; `fade(then)` darkens the screen for a moment.
export function Visitor({ visit, start, onPlace, onEnd, onWalk, fade }) {
  const { camera, gl, size } = useThree()
  const aspect = size.width / size.height
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const s = useRef(null)
  s.current ??= {
    place: start, t: 0, from: null, to: null, pushes: new Map(), walk: { x: LINE.start, v: 0, roll: 0, end: 0 }, lean: 0,
    turn: 0, wantTurn: 0, pitch: pitchOf(start === 'bank' ? BANK : WALK, aspect), aspect,
  }
  s.current.wantPitch ??= s.current.pitch
  s.current.aspect = aspect

  const moves = useMemo(() => {
    const me = s.current
    const arrive = (place) => {
      const at = place === 'bank' ? BANK : WALK
      const pitch = pitchOf(at, me.aspect)
      Object.assign(me, { place, turn: 0, wantTurn: 0, pitch, wantPitch: pitch, lean: 0 })
      Object.assign(me.walk, { v: 0, roll: 0 })
      onPlace(place)
    }
    const other = () => (me.goal = me.place === 'bank' ? 'street' : 'bank')
    return {
      arrive,
      cross() {
        if (me.place === 'river') return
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
        me.pushes.set(source, heading(kind, sign, me.turn))
        onWalk()
      },
      roll(kind, sign, metres) {
        if (me.place !== 'street') return
        me.walk.roll = THREE.MathUtils.clamp(me.walk.roll + heading(kind, sign, me.turn) * metres, -9, 9)
        onWalk()
      },
    }
  }, [still, fade, onPlace, onWalk])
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
      const k = 1 - Math.exp(-dt * 9)
      me.turn += (me.wantTurn - me.turn) * k
      me.pitch += (me.wantPitch - me.pitch) * k
      if (me.place === 'bank') at = { ...BANK, yaw: me.turn, pitch: me.pitch, slope: slopeOf(BANK, aspect) }
      else {
        const { x, end } = me.walk
        me.walk = stride(me.walk, [...me.pushes.values()].at(-1) ?? 0, dt)
        if (me.walk.end !== end) onEnd(me.walk.end)
        const pace = dt ? THREE.MathUtils.clamp((me.walk.x - x) / dt / SPEED, -1, 1) : 0
        me.lean += ((still ? 0 : LEAN * pace * Math.cos(me.turn)) - me.lean) * (1 - Math.exp(-dt * 2))
        at = { ...WALK, x: me.walk.x, yaw: me.turn + me.lean, pitch: me.pitch, slope: slopeOf(WALK, aspect) }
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
