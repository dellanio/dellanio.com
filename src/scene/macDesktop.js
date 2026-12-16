import { SITE_DATA } from '../content'
import { getLang, onLang, tr } from '../i18n'

// Coordinates are in desktop points. Keep the entire display in one texture
// so the existing monitor material, reflections and résumé hotspot still work.
const UI = '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif'
const MONO = 'Menlo, Consolas, "Liberation Mono", monospace'

function text(g, value, x, y, size, color, weight = 400, align = 'left', font = UI) {
  g.font = `${weight} ${size}px ${font}`
  g.textAlign = align
  g.fillStyle = color
  g.fillText(value, x, y)
  return g.measureText(value).width
}

function rect(g, x, y, w, h, radius, color) {
  g.beginPath()
  g.roundRect(x, y, w, h, radius)
  g.fillStyle = color
  g.fill()
}

function circle(g, x, y, r, color) {
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fillStyle = color
  g.fill()
}

function gradient(g, top, bottom, from, to) {
  const fill = g.createLinearGradient(0, top, 0, bottom)
  fill.addColorStop(0, from)
  fill.addColorStop(1, to)
  return fill
}

function lines(g, path, color, width = 2.3) {
  g.lineWidth = width
  g.strokeStyle = color
  g.stroke(new Path2D(path))
}

// Shared with the Mac Studio and mouse.
export function appleMark(g) {
  g.fillStyle = '#1c1c1e'
  g.fill(new Path2D('M50 34 C40 26 18 26 12 46 C5 66 15 94 30 102 C40 107 44 98 50 98 C56 102 62 107 70 102 C80 96 86 86 89 78 C78 72 74 56 86 48 C80 36 66 28 50 34'))
  g.beginPath()
  g.ellipse(60, 16, 7, 14, 0.65, 0, Math.PI * 2)
  g.fill()
}

function menuBar(g, date) {
  const ink = '#15151a'
  rect(g, 0, 0, 1280, 38, 0, 'rgba(252,250,253,.78)')
  g.save()
  g.translate(18, 4)
  g.scale(0.26, 0.26)
  appleMark(g)
  g.restore()
  const menus = getLang() === 'en'
    ? ['Preview', 'File', 'Edit', 'View', 'Go', 'Tools', 'Window', 'Help']
    : ['Pré-Visualização', 'Arquivo', 'Editar', 'Visualizar', 'Ir', 'Ferramentas', 'Janela', 'Ajuda']
  let left = 62
  menus.forEach((menu, i) => {
    left += text(g, menu, left, 25, 19, ink, i ? 500 : 700) + 25
  })
  const time = date.toTimeString().slice(0, 5)
  text(g, time, 1172, 26, 20, ink, 600, 'right')
  // Wi-Fi, battery, Spotlight and Notification Center.
  lines(g, 'M1012 15Q1026 3 1040 15 M1017 20Q1026 12 1035 20 M1022 24Q1026 20 1030 24', ink, 3.3)
  rect(g, 1060, 12, 29, 14, 3, '#0000')
  g.lineWidth = 1.8
  g.stroke()
  rect(g, 1063, 15, 21, 8, 1, ink)
  rect(g, 1091, 16, 2.5, 6, 1, ink)
  lines(g, 'M1211 23L1217 29 M1238 13H1258 M1238 19H1258 M1238 25H1253', ink, 2.8)
  circle(g, 1205, 17, 8, '#0000')
  g.stroke()
}

function windowFrame(g, x, y, w, h, dark, draw) {
  g.save()
  g.translate(x, y)
  g.shadowBlur = 42
  g.shadowOffsetY = 16
  g.shadowColor = '#0c07086e'
  rect(g, 0, 0, w, h, 16, dark ? 'rgba(21,23,31,.95)' : '#fbfbfc')
  g.shadowColor = 'transparent'
  g.clip()
  const bar = dark ? ['#505158', '#383a40'] : ['#f5f5f6', '#d7d8dc']
  rect(g, 0, 0, w, 48, 0, gradient(g, 0, 48, ...bar))
  rect(g, 0, 47, w, 1.5, 0, dark ? '#12141a' : '#b9babe')
  const colors = ['#ff5f57', '#ffbd2e', '#28c840']
  colors.forEach((color, i) => {
    circle(g, 25 + 25 * i, 24, 8.8, '#0003')
    circle(g, 25 + 25 * i, 24, 8, color)
  })
  draw()
  rect(g, 0, 0, w, h, 16, '#0000')
  g.strokeStyle = dark ? '#ffffff57' : '#ffffffaa'
  g.lineWidth = 2
  g.stroke()
  g.restore()
}

function profile(g, photo) {
  windowFrame(g, 72, 99, 730, 374, false, () => {
    const ink = '#171a20'
    const title = tr('Currículo.pdf', 'Résumé.pdf')
    text(g, title, 365, 31, 20, '#34353a', 600, 'center')
    // Preview toolbar
    lines(g, 'M632 19H626V35H647V19H641 M636.5 26V11 M630 17L636.5 11L643 17 M692 29L699 36', '#555961')
    circle(g, 686, 22, 9, '#0000')
    g.stroke()

    g.save()
    circle(g, 138, 208, 101, '#e4e7eb')
    g.clip()
    if (photo) {
      const crop = Math.min(photo.width, photo.height)
      g.drawImage(photo, (photo.width - crop) / 2, (photo.height - crop) * 0.14, crop, crop, 37, 107, 202, 202)
    } else text(g, 'DA', 138, 232, 68, '#77818e', 600, 'center')
    g.restore()

    const { name, jobTitle } = SITE_DATA.person
    text(g, name, 274, 134, 44, ink, 700)
    text(g, jobTitle + '  ·  Recife, BR', 276, 174, 23, '#414955', 600)
    text(g, tr('Mais de 15 anos em engenharia', '15+ years in software engineering,'), 276, 220, 22, '#303641', 500)
    text(g, tr('de software, arquitetura e IA aplicada.', 'architecture and applied AI.'), 276, 252, 22, '#303641', 500)
    rect(g, 275, 280, 221, 53, 13, gradient(g, 280, 333, '#1286ff', '#0667ee'))
    text(g, 'dellanio.com', 301, 314, 23, '#ffffff', 600)
    lines(g, 'M452 313L466 299 M453 299H466V312', '#fff', 2.7)
  })
}

function terminal(g) {
  windowFrame(g, 758, 320, 468, 254, true, () => {
    text(g, 'dellanio — zsh', 234, 30, 19, '#f4f5f7', 500, 'center')
    const white = '#f2f4ff'
    const green = '#99e697'
    const code = (value, x, y, color = white) => text(g, value, x, y, 21, color, 500, 'left', MONO)
    code('❯', 22, 82, green)
    code('cat stack.json', 48, 82)
    code('{', 22, 111)
    const stack = [
      ['api', '["Java", "Spring Boot"]'],
      ['web', '["React", "Angular"]'],
      ['ai', '["RAG", "LangChain"]'],
    ]
    stack.forEach(([key, value], i) => {
      const y = 140 + 29 * i
      const x = 43 + code('"' + key + '"', 43, y, '#8bd4ff')
      code(': ', x, y)
      code(value + (i === stack.length - 1 ? '' : ','), x + 25, y, '#ffce83')
    })
    code('}', 22, 227)
    rect(g, 43, 210, 11, 21, 1, '#e7e8ee')
  })
}

function dock(g, icons, date) {
  g.save()
  g.translate(360, 592)
  g.shadowColor = '#0a080854'
  g.shadowBlur = 22
  g.shadowOffsetY = 6
  rect(g, -8, 0, 576, 96, 21, 'rgba(236,237,241,.54)')
  g.shadowColor = 'transparent'
  g.lineWidth = 1.4
  g.strokeStyle = '#ffffff94'
  g.stroke()
  rect(g, 481, 11, 1.5, 73, 0, '#17151b58')
  if (icons) {
    g.shadowColor = '#0005'
    g.shadowBlur = 6
    g.shadowOffsetY = 3
    g.drawImage(icons, 0, 3, 560, 80)
    g.shadowColor = 'transparent'
    const month = date.toLocaleDateString(tr('pt-BR', 'en-US'), { month: 'short' })
    text(g, month.replace('.', '').toUpperCase(), 200, 26, 15, '#fff', 700, 'center')
    text(g, String(date.getDate()), 200, 64, 40, '#141414', 400, 'center')
    for (const x of [40, 360, 440]) circle(g, x, 86, 3.2, '#141414')
  }
  g.restore()
}

// Mojave Day from https://github.com/foxt/macOS-Wallpapers (local WebP).
// Offset the crop to leave the crest of the dune visible between windows.
function draw(g, { wallpaper, photo, icons }, date) {
  g.save()
  g.scale(g.canvas.width / 1280, g.canvas.height / 700)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  if (wallpaper) g.drawImage(wallpaper, 0, -65, 1600, 900)
  else rect(g, 0, 0, 1280, 700, 0, gradient(g, 0, 700, '#afc0dd', '#a56b32'))
  menuBar(g, date)
  profile(g, photo)
  terminal(g)
  dock(g, icons, date)
  g.restore()
}

export function setupDesktop(texture) {
  const assets = {}
  let disposed = false
  const g = texture.image.getContext('2d')
  function repaint() {
    draw(g, assets, new Date())
    texture.needsUpdate = true
    texture.dispatchEvent({ type: 'repaint' })
  }
  const unsubscribe = onLang(repaint)
  let timer
  function tick() {
    clearTimeout(timer)
    if (document.hidden) return
    repaint()
    timer = setTimeout(tick, 60000 - Date.now() % 60000)
  }
  tick()
  // Decode in parallel, but upload the full-resolution canvas only once.
  const files = { wallpaper: 'mojave-day.webp', photo: 'dellanio.webp', icons: 'mojave-dock.svg' }
  Promise.allSettled(Object.entries(files).map(async ([key, path]) => {
    const image = new Image()
    image.src = '/textures/' + path
    await image.decode()
    assets[key] = image
  })).then(() => {
    if (!disposed) repaint()
  })
  document.addEventListener('visibilitychange', tick)
  texture.addEventListener('dispose', () => {
    disposed = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', tick)
    unsubscribe()
  })
  return texture
}
