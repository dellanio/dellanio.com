import React, { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Morph } from '../primitives'
import { Wood } from '../Wood'
import { LAYOUT } from '../layout'
import { useLang } from '../../i18n'

// The office sign, from the reference photo: a long walnut board in a thin brass
// frame, held by six screws, with the hexagonal D and the name raised in brass.
const W = 2.25, H = 0.49, BOARD = 0.026

// ---- Geometric capitals, one unit tall. `s` is the thickness of an upright, `b` of a bar.
const path = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
const hole = (shape, draw) => {
  const h = new THREE.Path()
  draw(h)
  shape.holes.push(h)
  return shape
}
const deg = Math.PI / 180

// An open ring from one angle to the other, counterclockwise; `end` may add points before it turns back.
function ring(cx, rx, ry, s, b, from, to, back = to, end) {
  const g = new THREE.Shape()
  g.absellipse(cx, 0.5, rx, ry, from * deg, to * deg, false)
  end?.(g)
  g.absellipse(cx, 0.5, rx - s, ry - b, back * deg, from * deg, true)
  g.closePath()
  return g
}

// The bowl of P and R; R keeps its leg.
function bowl(s, b, leg) {
  const x = 0.4, r = 0.35, y = 1 - r
  const g = new THREE.Shape()
  g.moveTo(0, 0)
  g.lineTo(0, 1)
  g.lineTo(x, 1)
  if (leg) {
    g.absellipse(x, y, r, r, 90 * deg, -68 * deg, true)
    g.lineTo(0.79, 0)
    g.lineTo(0.79 - s * 1.18, 0)
    g.lineTo(0.355, 1 - 2 * r)
  } else g.absellipse(x, y, r, r, 90 * deg, -90 * deg, true)
  g.lineTo(s, 1 - 2 * r)
  g.lineTo(s, 0)
  return hole(g, (h) => {
    h.moveTo(s, 1 - b)
    h.lineTo(s, 1 - 2 * r + b)
    h.lineTo(x, 1 - 2 * r + b)
    h.absellipse(x, y, r - s, r - b, -90 * deg, 90 * deg, false)
  })
}

const GLYPHS = {
  D: (s, b) => {
    const g = new THREE.Shape()
    g.moveTo(0, 0)
    g.lineTo(0, 1)
    g.lineTo(0.4, 1)
    g.absellipse(0.4, 0.5, 0.49, 0.5, 90 * deg, -90 * deg, true)
    return [0.89, hole(g, (h) => {
      h.moveTo(s, 1 - b)
      h.lineTo(s, b)
      h.lineTo(0.39, b)
      h.absellipse(0.39, 0.5, 0.5 - s, 0.5 - b, -90 * deg, 90 * deg, false)
    })]
  },
  E: (s, b) => [0.72, path([[0, 0], [0, 1], [0.71, 1], [0.71, 1 - b], [s, 1 - b], [s, 0.5 + b / 2], [0.64, 0.5 + b / 2], [0.64, 0.5 - b / 2], [s, 0.5 - b / 2], [s, b], [0.72, b], [0.72, 0]])],
  L: (s, b) => [0.66, path([[0, 0], [0, 1], [s, 1], [s, b], [0.66, b], [0.66, 0]])],
  I: (s) => [s, path([[0, 0], [0, 1], [s, 1], [s, 0]])],
  N: (s) => [0.84, path([[0, 0], [0, 1], [s * 0.85, 1], [0.84 - s, 0.37], [0.84 - s, 1], [0.84, 1], [0.84, 0], [0.84 - s * 0.85, 0], [s, 0.63], [s, 0]])],
  H: (s, b) => [0.83, path([[0, 0], [0, 1], [s, 1], [s, 0.5 + b / 2], [0.83 - s, 0.5 + b / 2], [0.83 - s, 1], [0.83, 1], [0.83, 0], [0.83 - s, 0], [0.83 - s, 0.5 - b / 2], [s, 0.5 - b / 2], [s, 0]])],
  T: (s, b) => [0.8, path([[0.4 - s / 2, 0], [0.4 - s / 2, 1 - b], [0, 1 - b], [0, 1], [0.8, 1], [0.8, 1 - b], [0.4 + s / 2, 1 - b], [0.4 + s / 2, 0]])],
  A: (s, b) => {
    // legs that lean 0.4 over their height, joined by a bar
    const lean = 0.41, foot = s * 1.09, wide = 2 * lean + foot, low = 0.21, high = low + b * 0.95
    const inner = (y) => foot + lean * y
    const apex = (wide / 2 - foot) / lean
    return [wide, hole(
      path([[0, 0], [lean, 1], [lean + foot, 1], [wide, 0], [wide - foot, 0], [wide - inner(low), low], [inner(low), low], [foot, 0]]),
      (h) => {
        h.moveTo(inner(high), high)
        h.lineTo(wide - inner(high), high)
        h.lineTo(wide / 2, apex)
        h.closePath()
      },
    )]
  },
  O: (s, b) => {
    const g = new THREE.Shape()
    g.absellipse(0.53, 0.5, 0.53, 0.515, 0, 2 * Math.PI, false)
    return [1.06, hole(g, (h) => h.absellipse(0.53, 0.5, 0.53 - s, 0.515 - b, 0, 2 * Math.PI, true))]
  },
  C: (s, b) => [0.92, ring(0.53, 0.53, 0.515, s, b, 46, 314)],
  G: (s, b) => [0.94, ring(0.53, 0.53, 0.515, s, b, 48, 318, 306, (g) => {
    g.lineTo(0.924, 0.53)
    g.lineTo(0.924 - s, 0.53)
  })],
  P: (s, b) => [0.75, bowl(s, b)],
  R: (s, b) => [0.79, bowl(s, b, true)],
  U: (s, b) => {
    const g = new THREE.Shape()
    g.moveTo(0, 1)
    g.lineTo(0, 0.4)
    g.absellipse(0.41, 0.4, 0.41, 0.415, 180 * deg, 360 * deg, false)
    g.lineTo(0.82, 1)
    g.lineTo(0.82 - s, 1)
    g.lineTo(0.82 - s, 0.4)
    g.absellipse(0.41, 0.4, 0.41 - s, 0.415 - b, 0, 180 * deg, true)
    g.lineTo(s, 1)
    return [0.82, g]
  },
  '•': () => {
    const g = new THREE.Shape()
    g.absarc(0.14, 0.5, 0.14, 0, 2 * Math.PI, false)
    return [0.28, g]
  },
}

// Shapes cut out of brass plate, standing on the plane z = 0, with a fine polished edge.
function plate(shapes, scale, depth, bevel, at = [0, 0]) {
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth: (depth - bevel) / scale, bevelThickness: bevel / scale, bevelSize: bevel / scale, bevelOffset: -bevel / scale, bevelSegments: 2, curveSegments: 18,
  })
  return g.scale(scale, scale, scale).translate(at[0], at[1], 0)
}

// A line of capitals of height `cap` spread to exactly `width`, from the left end of its baseline.
function line(text, { cap, width, s, b, depth, bevel, at }) {
  const letters = [...text].map((c) => (c === ' ' ? null : GLYPHS[c](s, b)))
  const ink = letters.reduce((sum, l) => sum + (l ? l[0] : 0.3), 0)
  const gap = (width / cap - ink) / (letters.length - 1)
  let x = 0
  const parts = []
  for (const l of letters) {
    if (l) parts.push(plate(l[1], cap, depth, bevel, [at[0] + x * cap, at[1]]))
    x += (l ? l[0] : 0.3) + gap
  }
  return mergeGeometries(parts)
}

// The hexagonal D in three strips, for a hexagon of radius 1.
const LOGO = [
  path([[-0.866, -0.5], [-0.866, 0.5], [-0.645, 0.6276], [-0.645, -0.6276]]),
  path([[0, 1], [0.866, 0.5], [0.866, -0.5], [0, -1], [-0.21, -0.8787], [0.656, -0.3787], [0.656, 0.3787], [-0.21, 0.8787]]),
  path([[-0.366, 0.7887], [0.5, 0.2887], [0.5, -0.2887], [-0.366, -0.7887], [-0.5, -0.7113], [-0.5, 0.462], [-0.28, 0.335], [-0.28, -0.508], [0.3, -0.1732], [0.3, 0.1732], [-0.5, 0.635], [-0.5, 0.7113]]),
]

const NAME = 1.36, LEFT = -0.545, EMBLEM = 0.155
const SUBLINE = { pt: 'ENGENHARIA • PRODUTO • IA', en: 'ENGINEERING • PRODUCT • AI' }

// Brushed brass, lacquered: warm even where the room it reflects is dark.
const brass = new THREE.MeshStandardMaterial({ color: '#e6c47c', metalness: 0.84, roughness: 0.36 })
brass.defines.OFFICE_FIBRE = 'vec3(14.0, 700.0, 700.0)'
const slot = new THREE.MeshStandardMaterial({ color: '#3b2912', metalness: 0.5, roughness: 0.7 })

let fixed
function fittings() {
  if (fixed) return fixed
  const w = W / 2, h = H / 2, t = 0.02
  const border = hole(path([[-w, -h], [w, -h], [w, h], [-w, h]]), (p) => {
    p.moveTo(-w + t, -h + t)
    p.lineTo(-w + t, h - t)
    p.lineTo(w - t, h - t)
    p.lineTo(w - t, -h + t)
    p.closePath()
  })
  const heads = [], cuts = []
  for (const [i, x] of [-w + 0.055, 0, w - 0.055].entries()) for (const y of [-h + 0.047, h - 0.047]) {
    const head = new THREE.SphereGeometry(0.0125, 20, 8, 0, 2 * Math.PI, 0, 0.75).rotateX(Math.PI / 2)
    heads.push(head.translate(x, y, BOARD - 0.0125 * Math.cos(0.75)))
    cuts.push(new THREE.BoxGeometry(0.0125, 0.0018, 0.001).rotateZ(i * 1.1 + y * 5).translate(x, y, BOARD + 0.0033))
  }
  fixed = {
    metal: mergeGeometries([
      plate(border, 1, BOARD + 0.011, 0.0025),
      plate(LOGO, EMBLEM, 0.016, 0.0018, [LEFT - 0.1 - 0.866 * EMBLEM, 0]).translate(0, 0, BOARD),
      line('DELLANIO', { cap: 0.19, width: NAME, s: 0.205, b: 0.175, depth: 0.016, bevel: 0.0018, at: [LEFT, -0.0365] }).translate(0, 0, BOARD),
      ...heads,
    ].map((g) => (g.index ? g.toNonIndexed() : g))),
    cuts: mergeGeometries(cuts),
  }
  return fixed
}

const sublines = {}
const subline = (lang) => (sublines[lang] ??= line(SUBLINE[lang], { cap: 0.062, width: NAME, s: 0.175, b: 0.155, depth: 0.009, bevel: 0.001, at: [LEFT, -0.1545] }).translate(0, 0, BOARD))

export function DaySign() {
  const lang = useLang()
  const { metal, cuts } = useMemo(fittings, [])
  return (
    <Morph phase="day" delay={0.14} {...LAYOUT.daySign}>
      <Wood tone="walnut" size={[W - 0.01, H - 0.01, BOARD]} position={[0, 0, BOARD / 2]} />
      <mesh geometry={metal} material={brass} castShadow receiveShadow />
      <mesh geometry={cuts} material={slot} />
      {/* on its own, so that it can change with the language */}
      <mesh geometry={subline(lang)} material={brass} castShadow receiveShadow userData={{ noMerge: true }} />
    </Morph>
  )
}
