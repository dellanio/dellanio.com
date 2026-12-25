import { advance, stage } from './timeline.js'

// The wait while the street loads: by night, a pen draws the row of houses;
// each one gets its paint when its files arrive, and the day breaks. `row` and
// `image` come from bake/desenho.py, seen by the camera that greets the visitor,
// so the drawing lies exactly over the scene that takes its place.
//
// Preparing the scene holds the page now and then. By then the drawing is done,
// and what still moves (light, sky, camera) are CSS transitions, given a little
// ahead: the browser carries on with them by itself.

const FOV = 19, SPAN = 24 // the `margem` view in ../Street.jsx: height in degrees, or width on upright screens
const BANK = [-0.0629, -0.0748], MIRROR = -0.0704 // the river wall's top and foot, and where the water turns the picture over
const PENS = 6
const START = 0.86 // the camera begins this much further away
const INK = '#f6e3bb'
const EVERY = 180, SLOW = 520 // ms between two of those transitions, and how long each lasts (.dawn-slow)

const rad = (d) => d * Math.PI / 180

// Pixels per tangent: how large the drawing is on this screen.
export function scaleFor(width, height) {
  const upright = 2 * Math.atan(Math.tan(rad(SPAN / 2)) * height / width)
  return height / 2 / Math.tan(Math.min(rad(78), Math.max(rad(FOV), upright)) / 2)
}

// One house's strokes, dealt to a few pens that all draw at once.
function prepare(lines) {
  const pens = Array.from({ length: PENS }, () => ({ parts: [], length: 0, at: 0, drawn: 0 }))
  lines.forEach((s, k) => {
    const pen = pens[k % PENS]
    let x = s[0], y = s[1]
    for (let i = 2; i < s.length; i += 2) {
      const x1 = x + s[i], y1 = y + s[i + 1], long = Math.hypot(s[i], s[i + 1])
      pen.parts.push([x, y, x1, y1, pen.length, long])
      pen.length += long
      x = x1; y = y1
    }
  })
  return pens
}

const div = (name, parent) => parent.appendChild(Object.assign(document.createElement('div'), { className: name }))

export function createDawn(root, { row, image, label, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches }) {
  const box = div('dawn', root)
  const status = document.createElement('p')
  status.className = 'dawn-status'
  status.setAttribute('role', 'progressbar')
  let target = 0, shown = 0, last = 0, began = 0, frame = 0, arrived = null, percent = -1

  const here = new Set()
  let paintFrame = () => {}, layout = () => {}
  if (!reduced) {
    const [u0, v0, u1, v1] = row.box, [w, h] = row.size
    const houses = row.houses.filter((o) => o.name !== 'bank'), shore = row.houses.find((o) => o.name === 'bank')
    // from the middle of the view outwards
    const middle = -u0 / (u1 - u0) * w
    const away = (o) => Math.max(o.from - middle, middle - o.to, 0)
    houses.sort((a, b) => away(a) - away(b))

    const sky = div('dawn-sky dawn-slow', box)
    div('dawn-stars', sky)
    const day = div('dawn-day dawn-slow', box)
    const view = div('dawn-view dawn-slow', box)
    const wall = div('dawn-wall', view), earth = div('dawn-earth dawn-slow', wall)
    const water = div('dawn-water', view)
    const copies = [div('dawn-row', view), div('dawn-row dawn-mirror', water)].map((el, i) => {
      const colours = div('dawn-colours dawn-slow', el)
      const paint = houses.map((o) => {
        const p = div('dawn-paint', colours)
        const wide = (o.to - o.from) / w
        Object.assign(p.style, {
          left: `${o.from / w * 100}%`, width: `${wide * 100}%`, backgroundImage: `url("${image}")`,
          backgroundSize: `${100 / wide}% auto`, backgroundPosition: `${o.from / Math.max(1, w - (o.to - o.from)) * 100}% 0`,
        })
        return p
      })
      const canvas = el.appendChild(document.createElement('canvas'))
      canvas.className = 'dawn-slow'
      return { el, colours, paint, canvas, ink: canvas.getContext('2d'), share: i ? 0.4 : 1 }
    })
    const ripples = div('dawn-ripples', div('dawn-moving dawn-slow', water)).parentNode
    const sun = div('dawn-sun dawn-slow', box)
    const pens = houses.map((o) => prepare(o.lines)), ground = prepare(shore.lines)

    const draw = (all, amount) => {
      for (const pen of all) {
        const want = pen.length * amount
        if (want <= pen.drawn) continue
        const path = []
        for (; pen.at < pen.parts.length; pen.at++) {
          const [x0, y0, x1, y1, from, long] = pen.parts[pen.at]
          if (from >= want) break
          const a = Math.max(0, (pen.drawn - from) / long), b = Math.min(1, (want - from) / long)
          path.push([x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b])
          if (b < 1) break
        }
        pen.drawn = want
        for (const { ink } of copies) {
          ink.beginPath()
          for (const [ax, ay, bx, by] of path) { ink.moveTo(ax, ay); ink.lineTo(bx, by) }
          ink.stroke()
        }
      }
    }
    const again = () => { // a new size empties the canvases
      for (const pen of [...pens.flat(), ...ground]) pen.drawn = pen.at = 0
    }

    layout = () => {
      const { clientWidth: W, clientHeight: H } = box
      if (!W || !H) return
      const f = scaleFor(W, H), y = (v) => H / 2 - v * f
      const wide = (u1 - u0) * f, tall = (v1 - v0) * f
      for (const { el, canvas, ink, share } of copies) {
        Object.assign(el.style, { left: `${W / 2 + u0 * f}px`, width: `${wide}px`, height: `${tall}px` })
        canvas.width = Math.round(Math.min(4096, wide * Math.min(devicePixelRatio, 2)) * share)
        canvas.height = Math.round(canvas.width * h / w)
        const k = canvas.width / w
        ink.setTransform(k, 0, 0, k, 0, 0)
        ink.strokeStyle = INK
        ink.lineCap = ink.lineJoin = 'round'
        ink.lineWidth = Math.max(1.05, Math.min(1.5, wide / 2200)) * w / wide
      }
      box.style.setProperty('--shore', `${y(BANK[0]) / H * 100}%`)
      copies[0].el.style.top = `${y(v1)}px`
      Object.assign(wall.style, { top: `${y(BANK[0])}px`, height: `${(BANK[0] - BANK[1]) * f + 1}px` })
      water.style.top = `${y(BANK[1])}px`
      copies[1].el.style.top = `${(BANK[1] - MIRROR) * f}px` // turned over along the water line
      copies[1].el.style.transformOrigin = '0 0'
      copies[1].el.style.transform = `translateY(${(v1 - MIRROR) * f}px) scaleY(-1)`
      again()
    }

    let given = -Infinity
    paintFrame = (seconds) => {
      const { lines, dawn } = stage(shown, houses.length)
      draw(ground, Math.min(1, shown / 0.12))
      lines.forEach((amount, i) => {
        draw(pens[i], amount)
        if (amount === 1 && (here.has(houses[i].name) || shown === 1)) for (const c of copies) c.paint[i].style.opacity = 1
      })
      if (seconds * 1000 - given < EVERY && shown < 1) return
      given = seconds * 1000
      const lit = 0.58 + 0.42 * dawn
      for (const c of copies) {
        c.colours.style.opacity = lit
        c.canvas.style.opacity = 1 - 0.8 * dawn
      }
      earth.style.opacity = shown > 0.3 ? lit : 0
      day.style.opacity = dawn
      sky.style.opacity = 1 - dawn
      ripples.style.opacity = 0.25 + 0.4 * dawn
      view.style.transform = `scale(${(1 - (1 - START) * Math.exp(-seconds / 9) * (1 - dawn)).toFixed(5)})`
      sun.style.opacity = dawn * dawn * 0.5
    }
    paintFrame(0)
  } else { // the site's first loading, with a bar that tells how far it is
    box.className = 'dawn dawn-plain'
    box.id = 'arrival'
    box.innerHTML = `<div class="arrival-content">
      <div class="arrival-skyline" aria-hidden="true"><img src="${import.meta.env.BASE_URL}recife.svg" width="420" height="204" alt=""><span class="arrival-diamond"></span></div>
      <div class="arrival-brand">dellanio<span>.</span>com</div>
      <div class="arrival-track" aria-hidden="true"><div class="dawn-bar"></div></div>
    </div>`
    const bar = box.querySelector('.dawn-bar')
    paintFrame = () => { bar.style.transform = `scaleX(${shown})` }
  }
  ;(box.querySelector('.arrival-content') ?? box).append(status)

  const tick = (now) => {
    began ||= now
    const dt = Math.min(0.1, (now - (last || now)) / 1000)
    last = now
    shown = advance(shown, target, dt)
    if (1 - shown < 1e-4 && target === 1) shown = 1
    paintFrame((now - began) / 1000)
    const p = Math.floor(shown * 100)
    if (p !== percent) {
      percent = p
      status.textContent = label(p)
      status.setAttribute('aria-valuenow', p)
    }
    if (shown === 1 && arrived) { arrived(); arrived = null }
    frame = requestAnimationFrame(tick)
  }
  const hurry = () => { if (target === 1) shown = 1 }
  const resize = new ResizeObserver(layout)
  resize.observe(box)
  layout()
  addEventListener('pointerdown', hurry)
  addEventListener('keydown', hurry)
  frame = requestAnimationFrame(tick)

  const dispose = () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    removeEventListener('pointerdown', hurry)
    removeEventListener('keydown', hurry)
    box.remove()
  }
  return {
    progress(p) { target = Math.max(target, Math.min(1, p)) },
    // This house's files are here: it may have its paint.
    arrived(name) { here.add(name) },
    // Something went wrong: everything stays as it is, without the count.
    hold() {
      cancelAnimationFrame(frame)
      status.hidden = true
    },
    // The scene behind is ready to be seen: resolves once the drawing is gone.
    async finish() {
      target = 1
      if (shown < 1) await new Promise((done) => { arrived = done })
      if (!reduced) await new Promise((done) => setTimeout(done, SLOW))
      box.classList.add('leaving')
      await new Promise((done) => setTimeout(done, reduced ? 400 : 1500))
      dispose()
    },
    dispose,
  }
}
