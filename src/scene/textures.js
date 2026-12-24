import * as THREE from 'three'
import { setupDesktop } from './macDesktop'
import { LINKS, PROJECTS, projectLang } from '../content'
import { getLang, onLang, tr } from '../i18n'

function seeded(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw?.(c.getContext('2d'), w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeat[0], repeat[1])
  }
  return tex
}

const cache = new Map()
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)
}

function star(g, cx, cy, R, r, color) {
  g.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2
    const rad = k % 2 === 0 ? R : r
    g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad)
  }
  g.closePath()
  g.fillStyle = color
  g.fill()
}

// Pencil sketches pinned on the office pegboard: a colonial facade with a
// central tower ('facade'), a small church ('church') or the wireframe of a
// site and an app ('templates', for templates.dellanio.com), on off-white paper.
export function sketchTexture(kind) {
  return cached('sketch-' + kind, () =>
    canvasTexture(kind === 'facade' ? 640 : 400, kind === 'facade' ? 500 : 480, (g, w, h) => {
      const rnd = seeded(kind === 'facade' ? 3 : kind === 'templates' ? 13 : 8)
      g.fillStyle = '#fffdf6'
      g.fillRect(0, 0, w, h)
      if (kind === 'templates') {
        g.fillStyle = '#b5b3aa'
        for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) g.fillRect(x, y, 1.6, 1.6)
      }
      g.strokeStyle = kind === 'templates' ? '#101924' : '#2b2521'
      g.lineCap = 'round'
      const line = (x1, y1, x2, y2, lw = 2) => {
        g.lineWidth = lw * (kind === 'templates' ? 1.75 : 1.25)
        g.beginPath()
        // a little wobble, like a hand-drawn line
        g.moveTo(x1 + (rnd() - 0.5) * 1.5, y1 + (rnd() - 0.5) * 1.5)
        g.lineTo(x2 + (rnd() - 0.5) * 1.5, y2 + (rnd() - 0.5) * 1.5)
        g.stroke()
      }
      const rect = (x, y, rw, rh, lw) => {
        line(x, y, x + rw, y, lw)
        line(x + rw, y, x + rw, y + rh, lw)
        line(x + rw, y + rh, x, y + rh, lw)
        line(x, y + rh, x, y, lw)
      }
      const arch = (x, y, rw, rh) => {
        g.lineWidth = 2.1
        g.beginPath()
        g.moveTo(x, y + rh)
        g.lineTo(x, y + rw / 2)
        g.arc(x + rw / 2, y + rw / 2, rw / 2, Math.PI, 0)
        g.lineTo(x + rw, y + rh)
        g.stroke()
      }
      if (kind === 'facade') {
        const base = h * 0.86
        line(w * 0.06, base, w * 0.94, base, 2.5)
        rect(w * 0.12, h * 0.38, w * 0.76, base - h * 0.38, 2.2)
        rect(w * 0.4, h * 0.16, w * 0.2, h * 0.22, 2)
        line(w * 0.38, h * 0.16, w * 0.5, h * 0.07, 2)
        line(w * 0.5, h * 0.07, w * 0.62, h * 0.16, 2)
        const opening = (x, y, height) => {
          arch(x, y, 40, height)
          arch(x + 4, y + 4, 32, height - 4)
          line(x + 20, y + 4, x + 20, y + height, 1.5)
          for (const dx of [9, 31]) line(x + dx, y + 10, x + 20, y + 21, 1.2)
          line(x - 1, y + 21, x + 41, y + 21, 2)
          for (let i = 0; i < 2; i++) {
            rect(x + 7 + 16 * i, y + 25, 10, height - 30, 1)
            line(x + 7 + 16 * i, y + 39, x + 17 + 16 * i, y + 39, 1)
          }
          rect(x - 3, y + height, 46, 4, 1.4)
        }
        opening(278, 100, 69)
        opening(322, 100, 69)
        for (const side of [-1, 1]) {
          line(320, 43, 320 + side * 61, 78, 1.5)
          line(320 + side * 54, 83, 320 + side * 54, 180, 1.4)
          line(320 + side * 64, 131, 320 + side * 110, 181, 2)
          for (const offset of [222, 242]) line(320 + side * offset, 202, 320 + side * offset, base, 1.5)
          const finial = 320 + side * 232
          line(finial - 8, 178, finial, 152)
          line(finial + 8, 178, finial, 152)
        }
        rect(245, 80, 150, 7, 2)
        rect(66, 180, 508, 10, 2)
        rect(72, 190, 496, 11, 1.5)
        rect(72, 293, 496, 8, 2)
        rect(76, 406, 488, 7, 1.5)
        for (let i = 0; i < 6; i++) {
          const x = 110 + i * 76
          opening(x, 214, 65)
          const door = i === 2 || i === 3
          if (door) g.fillRect(x - 4, 398, 48, 26)
          opening(x, 324, door ? 101 : 65)
        }
        for (let x = 74; x < 563; x += 5) line(x, 191, x + 4, 199, 0.9)
        g.fillStyle = '#26211d'
        g.font = '500 23px Arial, sans-serif'
        g.fillText('Recife Design', w * 0.08, h * 0.95)
      } else if (kind === 'templates') {
        // a browser window: tab bar with three dots, hero, a row of cards, footer
        rect(w * 0.08, h * 0.08, w * 0.66, h * 0.52, 2.2)
        line(w * 0.08, h * 0.15, w * 0.74, h * 0.15, 1.8)
        for (let i = 0; i < 3; i++) {
          g.lineWidth = 1.4
          g.beginPath()
          g.arc(w * (0.12 + i * 0.04), h * 0.115, 4, 0, Math.PI * 2)
          g.stroke()
        }
        rect(w * 0.13, h * 0.2, w * 0.56, h * 0.14, 1.6)
        line(w * 0.17, h * 0.25, w * 0.45, h * 0.25, 2.4)
        line(w * 0.17, h * 0.29, w * 0.36, h * 0.29, 1.2)
        for (let i = 0; i < 3; i++) rect(w * (0.13 + i * 0.195), h * 0.38, w * 0.17, h * 0.15, 1.4)
        for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) line(w * (0.15 + i * 0.195), h * (0.47 + k * 0.03), w * (0.27 + i * 0.195), h * (0.47 + k * 0.03), 0.9)
        // The phone overlaps the browser, hiding the last card beneath it.
        g.fillStyle = '#fffdf6'
        g.fillRect(w * 0.66, h * 0.36, w * 0.24, h * 0.42)
        rect(w * 0.66, h * 0.36, w * 0.24, h * 0.42, 2)
        line(w * 0.75, h * 0.39, w * 0.81, h * 0.39, 1.4)
        rect(w * 0.69, h * 0.43, w * 0.18, h * 0.08, 1.2)
        for (let k = 0; k < 3; k++) rect(w * 0.69, h * (0.54 + k * 0.07), w * 0.18, h * 0.05, 1)
        // little curly braces: templates for software too
        g.fillStyle = 'rgba(40,36,32,0.8)'
        g.font = 'bold 44px Georgia, serif'
        g.fillText('{ }', w * 0.12, h * 0.75)
        g.fillStyle = '#101924'
        g.font = 'bold 34px Arial, sans-serif'
        g.fillText('TEMPLATES', w * 0.1, h * 0.92)
      } else {
        const base = h * 0.84
        line(w * 0.08, base, w * 0.92, base, 2.2)
        rect(w * 0.22, h * 0.45, w * 0.56, base - h * 0.45, 2)
        line(w * 0.2, h * 0.45, w * 0.5, h * 0.3, 2)
        line(w * 0.5, h * 0.3, w * 0.8, h * 0.45, 2)
        rect(w * 0.42, h * 0.14, w * 0.16, h * 0.18, 2)
        line(w * 0.5, h * 0.04, w * 0.5, h * 0.12, 2)
        line(w * 0.46, h * 0.07, w * 0.54, h * 0.07, 2)
        arch(187, 81, 26, 57)
        arch(169, 290, 62, 113)
        line(200, 300, 200, 402)
        line(93, 210, 200, 151)
        line(307, 210, 200, 151)
        for (const x of [96, 304]) line(x, 220, x, 402, 1.4)
        for (let i = 0; i < 10; i++) line(178 + i * 5, 334, 178 + i * 5, 400, 0.8)
        arch(w * 0.44, h * 0.62, w * 0.12, h * 0.22)
        arch(w * 0.28, h * 0.52, w * 0.07, h * 0.12)
        arch(w * 0.65, h * 0.52, w * 0.07, h * 0.12)
      }
    }),
  )
}

// Pool-table baize: a fine, even nap with no direction, so the cloth reads as
// felt rather than as a woven or scratched surface.
export const baizeTexture = () =>
  cached('baize', () =>
    canvasTexture(
      256,
      256,
      (g, w, h) => {
        const rnd = seeded(31)
        g.fillStyle = '#ffffff'
        g.fillRect(0, 0, w, h)
        const img = g.getImageData(0, 0, w, h)
        for (let i = 0; i < img.data.length; i += 4) {
          const n = 236 + (rnd() - 0.5) * 22
          img.data[i] = img.data[i + 1] = img.data[i + 2] = n
        }
        g.putImageData(img, 0, 0)
      },
      [8, 8],
    ),
  )

// Canvas textures with words on them redraw when the site language changes
// (glTF screen copies listen for 'repaint').
function translated(tex, draw) {
  onLang(() => {
    draw(tex.image.getContext('2d'), tex.image.width, tex.image.height)
    tex.needsUpdate = true
    tex.dispatchEvent({ type: 'repaint' })
  })
  return tex
}

// Tablet on the sideboard, open on the contact page: who to talk to on the left,
// the agents at work and the data they bring on the right.
const TABLET = [1400, 1050]
let portrait = null
export const tabletTexture = () =>
  cached('tablet', () => {
    const tex = translated(canvasTexture(...TABLET, drawTablet), drawTablet)
    const image = new Image()
    image.onload = () => {
      portrait = image
      drawTablet(tex.image.getContext('2d'))
      tex.needsUpdate = true
      tex.dispatchEvent({ type: 'repaint' })
    }
    image.src = '/textures/dellanio.webp'
    return tex
  })

const GITHUB = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z'
const HANDSET = 'M5.2 3.6c.3-.3.8-.3 1 .1l1 1.6c.2.3.1.7-.1.9l-.7.7c.5 1.2 1.5 2.2 2.7 2.7l.7-.7c.2-.2.6-.3.9-.1l1.6 1c.4.2.4.7.1 1-.7.9-1.7 1.3-2.8 1C6.7 11 5 9.3 4.2 6.4c-.3-1.1.1-2.1 1-2.8z'

function drawTablet(g) {
  const [w, h] = TABLET
  const font = (weight, size) => { g.font = `${weight} ${size}px "Space Grotesk", "Segoe UI", sans-serif` }
  const text = (string, x, y, colour) => { g.fillStyle = colour; g.fillText(string, x, y) }
  const card = (x, y, cw, ch, r) => {
    g.beginPath(); g.roundRect(x, y, cw, ch, r)
    g.fillStyle = 'rgba(214,232,255,0.075)'; g.fill()
    g.strokeStyle = 'rgba(214,232,255,0.14)'; g.lineWidth = 2; g.stroke()
  }
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  const ground = g.createLinearGradient(0, 0, w, h)
  ground.addColorStop(0, '#0b1a34')
  ground.addColorStop(0.55, '#0a2140')
  ground.addColorStop(1, '#0a1226')
  g.fillStyle = ground
  g.fillRect(0, 0, w, h)
  for (const [x, y, r, colour] of [[1230, 60, 620, '40,120,170'], [120, 1000, 560, '28,70,150'], [1300, 1050, 460, '70,60,150']]) {
    const haze = g.createRadialGradient(x, y, 0, x, y, r)
    haze.addColorStop(0, `rgba(${colour},0.42)`)
    haze.addColorStop(1, `rgba(${colour},0)`)
    g.fillStyle = haze
    g.fillRect(0, 0, w, h)
  }

  // status bar
  font(600, 27)
  text('9:41', 70, 58, '#eaf2fb')
  g.strokeStyle = '#eaf2fb'
  g.lineWidth = 4
  g.lineCap = 'round'
  for (const r of [7, 14, 21]) { g.beginPath(); g.arc(1228, 57, r, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke() }
  g.lineWidth = 2.5
  g.beginPath(); g.roundRect(1268, 38, 50, 23, 7); g.stroke()
  g.fillStyle = '#eaf2fb'
  g.beginPath(); g.roundRect(1272.5, 42.5, 34, 14, 3.5); g.fill()
  g.beginPath(); g.roundRect(1321, 45, 4, 9, 2); g.fill()

  // who
  g.save()
  g.beginPath(); g.arc(142, 186, 68, 0, 7); g.fillStyle = '#24486f'; g.fill()
  g.clip()
  if (portrait) {
    const crop = Math.min(portrait.width, portrait.height)
    g.drawImage(portrait, (portrait.width - crop) / 2, (portrait.height - crop) * 0.14, crop, crop, 74, 118, 136, 136)
  }
  g.restore()
  g.strokeStyle = 'rgba(234,242,251,0.85)'
  g.lineWidth = 4
  g.beginPath(); g.arc(142, 186, 70, 0, 7); g.stroke()
  font(700, 60)
  text(tr('Vamos conversar?', "Let's talk"), 244, 186, '#f4f8fd')
  font(500, 31)
  text(tr('agentes · dados · pessoas', 'agents · data · people'), 246, 234, '#8ecbf5')

  // where
  const rows = [['linkedin', '#0a66c2'], ['whatsapp', '#1fae57'], ['github', '#1c2128'], ['medium', '#f2f2ee']]
  rows.forEach(([key, colour], i) => {
    const [name, handle = tr('Mande uma mensagem', 'Send a message')] = LINKS[getLang()][key].text.split(' — ')
    const y = 302 + i * 170
    card(70, y, 700, 148, 36)
    g.beginPath(); g.roundRect(98, y + 28, 92, 92, 24); g.fillStyle = colour; g.fill()
    g.save()
    g.translate(144, y + 74)
    g.fillStyle = '#ffffff'
    g.textAlign = 'center'
    if (key === 'linkedin') { font(800, 58); g.fillText('in', 0, 20) }
    else if (key === 'medium') { g.fillStyle = '#17171a'; font(800, 58); g.fillText('M', 0, 21) }
    else if (key === 'github') { g.scale(3.7, 3.7); g.translate(-8, -8); g.fill(new Path2D(GITHUB)) }
    else {
      g.strokeStyle = '#ffffff'; g.lineWidth = 5.5; g.lineJoin = 'round'
      g.beginPath(); g.arc(1, -1, 27, 2.72, 2.1 + Math.PI * 2); g.lineTo(-28, 28); g.closePath(); g.stroke()
      g.scale(3.5, 3.5); g.translate(-7.7, -8.1); g.fill(new Path2D(HANDSET))
    }
    g.restore()
    font(600, 38)
    text(name, 222, y + 68, '#f1f6fc')
    font(500, 28)
    text(handle, 222, y + 108, '#a5bcd6')
    g.strokeStyle = '#7f9bbb'; g.lineWidth = 5; g.lineJoin = 'round'
    g.beginPath(); g.moveTo(716, y + 58); g.lineTo(732, y + 74); g.lineTo(716, y + 90); g.stroke()
  })

  // the agents, in rings round the one that directs them
  card(806, 118, 524, 452, 36)
  font(600, 30)
  text(tr('Agentes', 'Agents'), 842, 170, '#f1f6fc')
  g.fillStyle = '#4ade9c'
  g.beginPath(); g.arc(1288, 160, 8, 0, 7); g.fill()
  const rnd = seeded(29)
  const hub = [1068, 366]
  const ring = (count, r, turn) => Array.from({ length: count }, (_, i) => {
    const a = turn + ((i + (rnd() - 0.5) * 0.45) / count) * Math.PI * 2
    return [hub[0] + Math.cos(a) * r * 1.28, hub[1] + Math.sin(a) * r]
  })
  const inner = ring(6, 78, 0.4), outer = ring(13, 150, 0.1)
  const link = (a, b, alpha) => {
    g.strokeStyle = `rgba(126,196,246,${alpha})`
    g.lineWidth = 2.4
    g.beginPath(); g.moveTo(...a)
    g.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.12, ...b); g.stroke()
  }
  for (const p of inner) link(hub, p, 0.6)
  outer.forEach((p) => {
    const near = [...inner].sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1]))
    link(near[0], p, 0.42)
    if (rnd() < 0.45) link(near[1], p, 0.22)
  })
  const node = ([x, y], r, colour) => {
    const glow = g.createRadialGradient(x, y, r * 0.5, x, y, r * 2.8)
    glow.addColorStop(0, colour + '66')
    glow.addColorStop(1, colour + '00')
    g.fillStyle = glow
    g.beginPath(); g.arc(x, y, r * 2.8, 0, 7); g.fill()
    g.fillStyle = colour
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
  }
  outer.forEach((p, i) => node(p, 7 + rnd() * 3, i % 4 ? '#5aa9ee' : '#7fe0d2'))
  inner.forEach((p) => node(p, 12, '#a7d6fb'))
  node(hub, 23, '#ffffff')

  // the data
  card(806, 604, 524, 376, 36)
  font(600, 30)
  text(tr('Dados', 'Data'), 842, 656, '#f1f6fc')
  const curve = [0.28, 0.4, 0.35, 0.55, 0.5, 0.74, 0.92].map((v, i) => [858 + i * 70, 916 - v * 206])
  g.strokeStyle = 'rgba(214,232,255,0.12)'
  g.lineWidth = 2
  for (const y of [716, 782, 848, 914]) { g.beginPath(); g.moveTo(842, y); g.lineTo(1294, y); g.stroke() }
  const trace = () => {
    g.moveTo(...curve[0])
    for (let i = 1; i < curve.length; i++) {
      const [a, b] = [curve[i - 1], curve[i]]
      g.bezierCurveTo(a[0] + 32, a[1], b[0] - 32, b[1], ...b)
    }
  }
  const under = g.createLinearGradient(0, 700, 0, 916)
  under.addColorStop(0, 'rgba(96,178,242,0.5)')
  under.addColorStop(1, 'rgba(96,178,242,0)')
  g.beginPath(); trace(); g.lineTo(1278, 916); g.lineTo(858, 916); g.closePath(); g.fillStyle = under; g.fill()
  g.beginPath(); trace(); g.strokeStyle = '#8accff'; g.lineWidth = 6; g.stroke()
  node(curve[6], 10, '#ffffff')
  font(500, 23)
  g.textAlign = 'center'
  const days = tr('S T Q Q S S D', 'M T W T F S S').split(' ')
  days.forEach((day, i) => text(day, 858 + i * 70, 952, '#8fa9c6'))

  g.fillStyle = 'rgba(234,242,251,0.8)' // home bar
  g.beginPath(); g.roundRect(545, 1018, 310, 8, 4); g.fill()
}

// The Studio Display uses the live desktop canvas, including language updates.
export const cvTexture = () =>
  cached('cv', () => setupDesktop(canvasTexture(2048, 1120)))

const LANG_COLORS = { TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572a5', 'C#': '#178600', AI: '#4fd89a', Web: '#209d94' }

// Real screenshots for some cards: the part of the image (x, y, w, h) shown in
// the card's picture slot, over a background colour for letterboxed crops.
const SHOTS = {
  'botroom.chat': { src: '/textures/portfolio/botroom.webp', crop: [0, 0, 644, 652], bg: '#110e27' },
  'memory-bridge': { src: '/textures/portfolio/memory-bridge.webp', crop: [80, 70, 680, 770], bg: '#1a0b35' },
  cmdwatch: { src: '/textures/portfolio/cmdwatch.webp', crop: [0, 0, 640, 640] },
  'I ♥ GitHub': { src: '/textures/portfolio/ilovegithub.webp', crop: [0, 0, 490, 496], bg: '#f9e9ce' },
  'slidezap.com.br': { src: '/textures/portfolio/slidezap.webp', crop: [0, 0, 517, 517], bg: '#45c4ff' },
}
const shotImages = {}

function drawShot(g, shot, img, x, y, w, h) {
  const pad = shot.pad || 0
  g.fillStyle = shot.bg || '#fff'
  g.fillRect(x, y, w, h)
  const [sx, sy, sw, sh] = shot.crop
  const s = Math.min((w - pad * 2) / sw, (h - pad * 2) / sh)
  const dw = sw * s
  const dh = sh * s
  g.drawImage(img, sx, sy, sw, sh, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
}

// Portfolio board: dark pinboard with the pinned GitHub projects. Repainted as
// each screenshot arrives.
export const portfolioTexture = () =>
  cached('portfolio', () => {
    const tex = canvasTexture(1280, 640, drawPortfolio)
    for (const [name, shot] of Object.entries(SHOTS)) {
      const img = new Image()
      img.onload = () => {
        shotImages[name] = img
        drawPortfolio(tex.image.getContext('2d'), 1280, 640)
        tex.needsUpdate = true
      }
      img.src = shot.src
    }
    return translated(tex, drawPortfolio)
  })

function drawPortfolio(g, w, h) {
  g.textAlign = 'left'
  g.fillStyle = '#22303f'
  g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(255,255,255,0.05)'
  for (let y = 20; y < h; y += 28) for (let x = 20; x < w; x += 28) g.fillRect(x, y, 4, 4)
  g.fillStyle = '#f4ead8'
  g.font = '600 40px Segoe UI, sans-serif'
  g.fillText(tr('P O R T F Ó L I O', 'P O R T F O L I O'), 50, 72)
  g.fillStyle = 'rgba(244,234,216,0.6)'
  g.font = '22px Segoe UI, sans-serif'
  g.fillText('github.com/dellanio', w - 260, 70)
  const cw = 182
  const gap = (w - 100 - cw * 6) / 5
  const pins = ['#2563eb', '#5fa8d3', '#b06cff', '#f6a04d', '#5fd39b', '#f2c14e']
  PROJECTS.forEach((p, i) => {
    const x = 50 + i * (cw + gap)
    const y = 130 + (i % 2) * 24
    g.save()
    g.translate(x + cw / 2, y)
    g.rotate((i % 2 ? 1 : -1) * 0.02)
    g.fillStyle = 'rgba(0,0,0,0.35)'
    g.fillRect(-cw / 2 + 8, 8, cw, 420)
    g.fillStyle = '#f7f1e6'
    g.fillRect(-cw / 2, 0, cw, 420)
    // "screenshot" block in the language colour
    const lc = LANG_COLORS[p.lang] || '#888'
    if (shotImages[p.name]) {
      drawShot(g, SHOTS[p.name], shotImages[p.name], -cw / 2 + 12, 16, cw - 24, 160)
      g.strokeStyle = 'rgba(0,0,0,0.12)'
      g.lineWidth = 1
      g.strokeRect(-cw / 2 + 12.5, 16.5, cw - 25, 159)
    } else {
      const grad = g.createLinearGradient(0, 16, 0, 176)
      grad.addColorStop(0, lc)
      grad.addColorStop(1, '#1d2633')
      g.fillStyle = grad
      g.fillRect(-cw / 2 + 12, 16, cw - 24, 160)
      g.fillStyle = 'rgba(255,255,255,0.9)'
      g.font = 'bold 44px Segoe UI, sans-serif'
      g.textAlign = 'center'
      g.fillText('</>', 0, 112)
      g.textAlign = 'left'
    }
    g.fillStyle = '#2a2a2a'
    g.font = `bold ${p.name.length > 15 ? 15 : 19}px Segoe UI, sans-serif`
    g.fillText(p.name, -cw / 2 + 12, 212)
    g.fillStyle = lc
    g.beginPath()
    g.arc(-cw / 2 + 18, 236, 6, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#666'
    g.font = '15px Segoe UI, sans-serif'
    g.fillText(projectLang(p, getLang()), -cw / 2 + 30, 241)
    // wrap the description
    g.fillStyle = '#555'
    g.font = '15px Segoe UI, sans-serif'
    let line = ''
    let ly = 274
    for (const word of p.desc[getLang()].split(' ')) {
      const test = line ? `${line} ${word}` : word
      if (g.measureText(test).width > cw - 24) {
        g.fillText(line, -cw / 2 + 12, ly)
        line = word
        ly += 21
        if (ly > 400) break
      } else line = test
    }
    if (ly <= 400) g.fillText(line, -cw / 2 + 12, ly)
    g.fillStyle = pins[i]
    g.beginPath()
    g.arc(0, -4, 11, 0, Math.PI * 2)
    g.fill()
    g.restore()
  })
}

export const dashboardTexture = () =>
  cached('dashboard', () =>
    canvasTexture(640, 380, (g, w, h) => {
      g.fillStyle = '#14161c'
      g.fillRect(0, 0, w, h)
      const cols = ['#2563eb', '#5fa8d3', '#f2c14e', '#81b29a']
      const rnd = seeded(3)
      for (let p = 0; p < 3; p++) {
        const x0 = 24 + p * 205
        g.fillStyle = '#1f222b'
        g.fillRect(x0, 24, 190, 150)
        for (let i = 0; i < 8; i++) {
          g.fillStyle = cols[(i + p) % 4]
          const bh = 20 + rnd() * 100
          g.fillRect(x0 + 14 + i * 21, 160 - bh, 14, bh)
        }
      }
      g.fillStyle = '#1f222b'
      g.fillRect(24, 194, 190, 162)
      g.lineWidth = 22
      ;[0.45, 0.3, 0.25].reduce((start, part, i) => {
        g.strokeStyle = cols[i]
        g.beginPath()
        g.arc(119, 275, 52, start, start + part * Math.PI * 2)
        g.stroke()
        return start + part * Math.PI * 2
      }, -Math.PI / 2)
      g.fillStyle = '#1f222b'
      g.fillRect(229, 194, 395, 162)
      g.strokeStyle = '#38bdf8'
      g.lineWidth = 4
      g.beginPath()
      for (let i = 0; i <= 12; i++) g.lineTo(245 + i * 30, 330 - (40 + Math.sin(i * 0.9) * 30 + i * 6))
      g.stroke()
    }),
  )

// The visitor's current month, for the wall calendars: its name and each day's
// place in the grid (weeks start on Sunday, up to six rows).
function monthGrid(locale) {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const first = new Date(year, month, 1).getDay()
  const count = new Date(year, month + 1, 0).getDate()
  return {
    name: now.toLocaleDateString(locale, { month: 'long' }).toUpperCase(),
    days: Array.from({ length: count }, (_, i) => ({ day: i + 1, col: (first + i) % 7, row: Math.floor((first + i) / 7) })),
  }
}

function drawCalendar(g, w, h) {
  const { name, days } = monthGrid(tr('pt-BR', 'en-US'))
  g.fillStyle = '#fbfaf5'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#3f7d3a'
  g.fillRect(0, 0, w, 120)
  g.fillStyle = '#fff'
  g.font = 'bold 30px Segoe UI, sans-serif'
  g.textAlign = 'center'
  g.fillText('RECIFE', w / 2, 70)
  g.fillStyle = '#c8553d'
  g.font = 'bold 20px Segoe UI, sans-serif'
  g.fillText(name, w / 2, 150)
  g.font = '15px Segoe UI, sans-serif'
  for (const { day, col, row } of days) {
    g.fillStyle = col === 0 ? '#c8553d' : '#444'
    g.fillText(String(day), 32 + col * 32, 183 + row * 28)
  }
}

export const calendarTexture = () => cached('calendar', () => translated(canvasTexture(256, 340, drawCalendar), drawCalendar))

const CHALK_FONT = '"Patrick Hand", "Segoe Print", "Comic Sans MS", cursive'
const ivory = '#fff9e7'
const ochre = '#ffcc61'

// Draw the tankard on the slate itself, so its strokes mipmap with the lettering.
function chalkMug(g) {
  g.save()
  g.translate(952, 195)
  g.rotate(0.115)
  function mark(path, color, width, fill) {
    const line = new Path2D(path)
    if (fill) {
      g.fillStyle = fill
      g.fill(line)
    }
    g.strokeStyle = color
    g.lineWidth = width
    g.stroke(line)
  }
  // Handle seen through the thick glass and the foot of the mug.
  mark('M80 -54 Q164 -76 154 -9 Q151 68 77 77 L76 45 Q122 41 123 -6 Q129 -34 81 -24 Z', ivory, 10, '#4b5348')
  mark('M104 -43 Q141 -50 139 -12', '#ced7c6', 6)
  mark('M-102 -75 L87 -76 L89 113 Q90 137 73 139 Q-6 148 -84 140 Q-101 139 -101 119 Z', ivory, 12, '#434638')
  mark('M-84 119 Q-3 127 71 118', '#d6e0ce', 7)
  const amber = g.createLinearGradient(-85, 0, 75, 0)
  amber.addColorStop(0, '#d57a21')
  amber.addColorStop(0.35, '#ffcc49')
  amber.addColorStop(0.75, '#f5a122')
  amber.addColorStop(1, '#c5701b')
  mark('M-85 -58 L71 -59 L72 95 Q-7 107 -85 95 Z', ochre, 6, amber)
  for (const x of [-61, -11, 39]) {
    mark(`M${x} -24 q-4 44 0 104`, '#b45917', 12)
    mark(`M${x + 9} -25 q-4 47 0 102`, '#fff0a1', 9)
  }
  mark('M-98 -26 L-98 58 M83 55 L83 85', '#fffef3', 7)
  // Broken foam outline, overhanging lobes and a run down the front.
  mark('M-111 -58 C-132 -76 -118 -115 -89 -112 C-87 -143 -50 -153 -29 -134 C-11 -177 46 -158 49 -127 C87 -142 106 -113 98 -94 C130 -71 108 -42 77 -50 Q59 -35 32 -46 Q13 -35 -9 -46 C-24 -48 -18 -13 -23 0 C-27 14 -47 11 -47 -4 L-49 -36 Q-69 -23 -84 -43 Q-110 -32 -111 -58 Z', '#3b3123', 11, ivory)
  mark('M-111 -58 C-132 -76 -118 -115 -89 -112 C-87 -143 -50 -153 -29 -134 C-11 -177 46 -158 49 -127 C87 -142 106 -113 98 -94', ivory, 9)
  mark('M-93 -73 Q-75 -94 -54 -82 M-23 -104 Q2 -126 20 -105 M40 -69 Q59 -84 74 -70', '#e9c780', 8)
  for (const [x, y, r] of [[-74, 25, 5], [-32, 42, 7], [15, 4, 6], [22, 60, 4], [61, 31, 5], [84, -153, 9], [-133, -118, 6]]) {
    g.beginPath()
    g.arc(x, y, r, 0, 2 * Math.PI)
    g.fillStyle = ivory
    g.fill()
  }
  mark('M-147 -49 l-41 -9 M-133 -77 l-29 -22 M-144 -21 l-37 12 M132 -100 l27 -23 M143 -79 l31 -8', ochre, 9)
  g.restore()
}

function drawChalkboard(g, w, h) {
  const rnd = seeded(11)
  g.save()
  g.fillStyle = '#1c2b27'
  g.fillRect(0, 0, w, h)
  // Wiped slate under dry, broken chalk strokes.
  for (let i = 0; i < 44; i++) {
    const x = rnd() * w, y = rnd() * h, r = 80 + rnd() * 210
    const cloud = g.createRadialGradient(x, y, 0, x, y, r)
    cloud.addColorStop(0, `rgba(230,237,222,${0.02 + rnd() * 0.047})`)
    cloud.addColorStop(1, 'rgba(230,237,222,0)')
    g.fillStyle = cloud
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  g.lineJoin = g.lineCap = 'round'
  g.textBaseline = 'alphabetic'
  function lettering(text, x, y, color, width, weight) {
    g.fillStyle = g.strokeStyle = color
    g.lineWidth = weight
    g.strokeText(text, x, y, width)
    g.fillText(text, x, y, width)
  }
  g.save()
  g.translate(417, 236)
  g.rotate(-0.036)
  g.textAlign = 'center'
  g.font = `204px ${CHALK_FONT}`
  lettering('PORÇÕES', 6, 9, '#926637', 664, 7)
  lettering('PORÇÕES', 0, 0, ivory, 664, 6)
  g.strokeStyle = ochre
  g.lineWidth = 11
  g.stroke(new Path2D('M-339 67 Q-45 48 323 70'))
  g.lineWidth = 5
  g.stroke(new Path2D('M-281 84 Q-34 67 223 80'))
  g.restore()
  chalkMug(g)

  const rows = [['Pastel', 20], ['Torresmo', 30], ['Cerveja gelada', 20]]
  rows.forEach(([name, price], i) => {
    const y = 490 + 183 * i
    g.textAlign = 'left'
    g.font = `120px ${CHALK_FONT}`
    lettering(name, 76, y, ivory, 698, 4)
    const start = 115 + Math.min(698, g.measureText(name).width)
    g.font = `128px ${CHALK_FONT}`
    g.textAlign = 'right'
    const value = 'R$ ' + price
    lettering(value, 1121, y, ochre, 258, 5)
    const end = 1085 - Math.min(258, g.measureText(value).width)
    g.fillStyle = '#c9c9ac'
    for (let x = end; x >= start; x -= 33) {
      g.beginPath()
      g.arc(x, y - 14 + rnd() * 4, 5 + rnd() * 2, 0, 2 * Math.PI)
      g.fill()
    }
  })
  g.lineWidth = 6
  g.strokeStyle = '#cdd1b2'
  g.stroke(new Path2D('M89 933 Q320 923 530 931 M670 931 Q867 923 1112 933'))
  star(g, 600, 930, 28, 9, ochre)
  g.fillStyle = 'rgba(24,34,27,0.33)'
  for (let i = 0; i < 19000; i++) {
    g.fillRect(rnd() * w, rnd() * h, 1 + 3 * rnd(), 1 + 2 * rnd())
  }
  g.restore()
}

export const chalkTexture = () =>
  cached('chalk', () => {
    const tex = canvasTexture(1200, 1000, drawChalkboard)
    document.fonts?.load(`104px ${CHALK_FONT}`).then(() => {
      drawChalkboard(tex.image.getContext('2d'), 1200, 1000)
      tex.needsUpdate = true
    })
    return tex
  })

// Calendar with a photo (the boteco's calendar sits where the window is by day).
export const posterTexture = () =>
  cached('poster', () =>
    canvasTexture(512, 680, (g, w, h) => {
      g.fillStyle = '#f8f6ef'
      g.fillRect(0, 0, w, h)
      g.drawImage(cityTexture(false).image, 180, 40, 600, 380, 24, 24, w - 48, 300)
      g.fillStyle = '#b3201c'
      g.font = 'bold 34px Segoe UI, sans-serif'
      g.textAlign = 'center'
      const { name, days } = monthGrid('pt-BR')
      g.fillText(name, w / 2, 380)
      g.font = '24px Segoe UI, sans-serif'
      for (const { day, col, row } of days) {
        g.fillStyle = col === 0 ? '#b3201c' : '#333'
        g.fillText(String(day), 61 + col * 65, 428 + row * 45)
      }
    }),
  )

// Varnished wood for the window shutters and frame: warm brown with long grain
// streaks, darker figure lines and a little sheen variation.
export const woodTexture = () =>
  cached('wood', () =>
    canvasTexture(512, 512, (g, w, h) => {
      const rnd = seeded(41)
      g.fillStyle = '#7a4524'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 260; i++) {
        const x = rnd() * w
        const dark = rnd() < 0.55
        g.strokeStyle = dark ? `rgba(48,22,8,${0.12 + rnd() * 0.25})` : `rgba(176,110,62,${0.08 + rnd() * 0.18})`
        g.lineWidth = 0.6 + rnd() * 2.6
        g.beginPath()
        g.moveTo(x, 0)
        const wob = 2 + rnd() * 6
        const f = 0.004 + rnd() * 0.01
        for (let y = 0; y <= h; y += 8) g.lineTo(x + Math.sin(y * f + i) * wob, y)
        g.stroke()
      }
      // a few knots' flame figure
      for (let k = 0; k < 4; k++) {
        const cx = rnd() * w
        const cy = rnd() * h
        for (let r = 4; r < 40; r += 3) {
          g.strokeStyle = `rgba(52,24,10,${0.25 - r / 200})`
          g.lineWidth = 1
          g.beginPath()
          g.ellipse(cx, cy, r * 0.35, r, 0, 0, Math.PI * 2)
          g.stroke()
        }
      }
    }, [1, 1]),
  )

// ---- robot office (day) ----

// Dark wood in a chevron/herringbone pattern.
export const herringboneTexture = () =>
  cached('herringbone', () =>
    canvasTexture(
      512,
      512,
      (g, w, h) => {
        const rnd = seeded(21)
        const C = 64
        const P = 32
        g.fillStyle = '#120d0a'
        g.fillRect(0, 0, w, h)
        for (let c = 0; c < w / C; c++) {
          const s = c % 2 ? 1 : -1
          const x0 = c * C
          for (let r = -3; r < h / P + 3; r++) {
            const y = r * P + (s > 0 ? 0 : C / 2)
            const tone = 28 + rnd() * 26
            g.fillStyle = `rgb(${tone + 22},${tone + 10},${tone})`
            g.beginPath()
            g.moveTo(x0 + 1, y + 1)
            g.lineTo(x0 + C - 1, y + s * (C / 2) + 1)
            g.lineTo(x0 + C - 1, y + s * (C / 2) + P - 1)
            g.lineTo(x0 + 1, y + P - 1)
            g.closePath()
            g.fill()
            g.fillStyle = 'rgba(255,220,180,0.04)'
            g.fillRect(x0 + 4, y + 6, C - 8, 2)
          }
        }
      },
      [6, 6],
    ),
  )

// Charcoal wall panels with faint vertical seams.
export const darkPanelTexture = () =>
  cached('darkPanel', () =>
    canvasTexture(
      512,
      512,
      (g, w, h) => {
        const rnd = seeded(5)
        g.fillStyle = '#2a2826'
        g.fillRect(0, 0, w, h)
        for (let i = 0; i < 300; i++) {
          g.fillStyle = `rgba(255,255,255,${rnd() * 0.02})`
          g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 30, 2 + rnd() * 30)
        }
        g.fillStyle = 'rgba(0,0,0,0.45)'
        for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 3, h)
        g.fillStyle = 'rgba(255,255,255,0.05)'
        for (let x = 3; x < w; x += 128) g.fillRect(x, 0, 1, h)
      },
      [4, 1],
    ),
  )

// Light grey rug with a double border line.
export const rugTexture = () =>
  cached('rug', () =>
    canvasTexture(1024, 768, (g, w, h) => {
      const rnd = seeded(8)
      g.fillStyle = '#a9a39b'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 4000; i++) {
        g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * 0.05})`
        g.fillRect(rnd() * w, rnd() * h, 2, 2)
      }
      g.strokeStyle = '#3a3633'
      g.lineWidth = 7
      g.strokeRect(48, 48, w - 96, h - 96)
      g.lineWidth = 3
      g.strokeRect(70, 70, w - 140, h - 140)
    }),
  )

// Spine label for the books stacked flat on the shelf.
export function spineTexture(text, bg) {
  return cached(`spine:${text}`, () =>
    canvasTexture(512, 64, (g, w, h) => {
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#efe6d2'
      g.font = '600 34px Georgia, serif'
      g.textBaseline = 'middle'
      g.fillText(text, 24, h / 2 + 2)
    }),
  )
}

// The robot's visor: black glass with two happy pink eyes.
export const robotFaceTexture = () =>
  cached('robotFace', () =>
    canvasTexture(256, 160, (g, w, h) => {
      g.fillStyle = '#07070a'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#ff8fd0'
      g.lineWidth = 12
      g.lineCap = 'round'
      for (const x of [86, 170]) {
        g.beginPath()
        g.arc(x, 92, 24, Math.PI * 1.15, Math.PI * 1.85)
        g.stroke()
      }
      g.strokeStyle = 'rgba(255,143,208,0.5)'
      g.lineWidth = 6
      g.beginPath()
      g.arc(128, 104, 14, Math.PI * 0.2, Math.PI * 0.8)
      g.stroke()
    }),
  )

// The view through the window: Recife Antigo by the sea, day or night.
export function cityTexture(night) {
  return cached(`city:${night}`, () =>
    canvasTexture(1024, 512, (g, w, h) => {
      const rnd = seeded(42)
      const sky = g.createLinearGradient(0, 0, 0, h * 0.55)
      if (night) {
        sky.addColorStop(0, '#0a0f24')
        sky.addColorStop(1, '#3a2546')
      } else {
        sky.addColorStop(0, '#7fc0ec')
        sky.addColorStop(1, '#f6e8c4')
      }
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)

      if (night) {
        for (let i = 0; i < 120; i++) {
          g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`
          g.fillRect(rnd() * w, rnd() * h * 0.4, 2, 2)
        }
        g.fillStyle = '#f5ecd0'
        g.beginPath()
        g.arc(w * 0.78, h * 0.14, 26, 0, Math.PI * 2)
        g.fill()
      } else {
        g.fillStyle = 'rgba(255,255,255,0.85)'
        for (const [x, y, s] of [
          [180, 70, 1],
          [620, 50, 1.3],
          [880, 100, 0.8],
        ]) {
          g.beginPath()
          g.ellipse(x, y, 70 * s, 18 * s, 0, 0, Math.PI * 2)
          g.ellipse(x + 40 * s, y - 12 * s, 45 * s, 20 * s, 0, 0, Math.PI * 2)
          g.fill()
        }
      }

      // Sea and the far shore
      const seaTop = h * 0.42
      g.fillStyle = night ? '#141a35' : '#3b8fb3'
      g.fillRect(0, seaTop, w, h * 0.2)
      g.fillStyle = night ? '#1d1830' : '#7aa7a0'
      g.fillRect(0, seaTop - 8, w, 10)
      if (night) {
        g.fillStyle = 'rgba(245,236,208,0.25)'
        for (let i = 0; i < 18; i++) g.fillRect(w * 0.78 - 30 + rnd() * 60, seaTop + 10 + i * 6, 20 + rnd() * 30, 2)
      } else {
        g.fillStyle = 'rgba(255,255,255,0.4)'
        for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, seaTop + 6 + rnd() * h * 0.18, 18, 2)
      }

      // Colonial facades
      const palette = ['#f2c14e', '#e07a5f', '#81b29a', '#f4f1de', '#5fa8d3', '#e5989b', '#f6bd60']
      let x = -20
      while (x < w) {
        const bw = 70 + rnd() * 60
        const bh = 130 + rnd() * 110
        const top = h - bh
        const color = palette[Math.floor(rnd() * palette.length)]
        g.fillStyle = color
        g.fillRect(x, top, bw, bh)
        if (night) {
          g.fillStyle = 'rgba(10,12,40,0.72)'
          g.fillRect(x, top, bw, bh)
        }
        g.fillStyle = night ? '#3a1f1a' : '#b5523b'
        g.fillRect(x - 4, top - 8, bw + 8, 10)
        for (let wy = top + 22; wy < h - 30; wy += 36)
          for (let wx = x + 12; wx < x + bw - 16; wx += 24) {
            const lit = night && rnd() > 0.45
            g.fillStyle = lit ? '#ffd27a' : night ? '#141428' : '#5a4636'
            g.fillRect(wx, wy, 12, 20)
          }
        x += bw + 4
      }

      // Palm trees in front
      for (const px of [120, 470, 820]) {
        g.strokeStyle = night ? '#1a1410' : '#6b4b2a'
        g.lineWidth = 9
        g.beginPath()
        g.moveTo(px, h)
        g.quadraticCurveTo(px + 20, h - 120, px + 6, h - 210)
        g.stroke()
        g.fillStyle = night ? '#0f1a12' : '#3f7d3a'
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2
          g.beginPath()
          g.ellipse(px + 6 + Math.cos(a) * 34, h - 210 + Math.sin(a) * 14, 42, 9, a, 0, Math.PI * 2)
          g.fill()
        }
      }
    }),
  )
}

// Yellow-painted wood for the bar chairs: a satin coat over visible grain, with
// the odd scuff where the paint wore through to bare wood. The bump map carries
// the grain so the light catches the ridges.
function drawPaintedWood(g, w, h, bump) {
  const rnd = seeded(bump ? 77 : 77) // same seed: bump and colour line up
  g.fillStyle = bump ? '#808080' : '#f1bb2a'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 340; i++) {
    const x = rnd() * w
    const tone = rnd()
    g.strokeStyle = bump
      ? `rgba(${tone < 0.5 ? '30,30,30' : '200,200,200'},${0.15 + rnd() * 0.3})`
      : tone < 0.6
        ? `rgba(120,70,6,${0.08 + rnd() * 0.2})`
        : `rgba(255,214,90,${0.06 + rnd() * 0.14})`
    g.lineWidth = 0.6 + rnd() * 2.2
    g.beginPath()
    g.moveTo(x, 0)
    const wob = 2 + rnd() * 5
    const f = 0.004 + rnd() * 0.01
    for (let y = 0; y <= h; y += 8) g.lineTo(x + Math.sin(y * f + i) * wob, y)
    g.stroke()
  }
  // worn spots: paint chipped to the wood underneath
  for (let k = 0; k < 14; k++) {
    const cx = rnd() * w
    const cy = rnd() * h
    const rx = 5 + rnd() * 14
    const ry = 2 + rnd() * 6
    g.fillStyle = bump ? 'rgba(60,60,60,0.7)' : `rgba(${120 + rnd() * 30},${78 + rnd() * 20},${34},${0.5 + rnd() * 0.3})`
    g.beginPath()
    g.ellipse(cx, cy, rx, ry, rnd() * 0.5 - 0.25, 0, Math.PI * 2)
    g.fill()
  }
}
export const paintedWoodTexture = () => cached('paintedWood', () => canvasTexture(512, 512, (g, w, h) => drawPaintedWood(g, w, h, false), [1, 1]))
export const paintedWoodBump = () =>
  cached('paintedWoodBump', () => {
    const t = canvasTexture(512, 512, (g, w, h) => drawPaintedWood(g, w, h, true), [1, 1])
    t.colorSpace = THREE.NoColorSpace
    return t
  })
