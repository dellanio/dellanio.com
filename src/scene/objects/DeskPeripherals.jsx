import React, { useMemo } from 'react'
import * as THREE from 'three'
import { LAYOUT } from '../layout'

// Millimetres in the plane of the desk. Compensate for the desk's non-uniform
// scale so the keys, Touch ID ring and mouse logo keep their proportions.
const scale = LAYOUT.desk.scale.map((s) => 0.001 / s)
const width = 570, depth = 170
const deck = (z) => 10 - 0.05 * z

function surface(width, height, paint) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  paint(c.getContext('2d'))
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

// Each ring runs clockwise in the x,z plane. All keycaps share one indexed
// mesh and a single atlas, including their bevels and the printed legends.
function geometry(build, uv) {
  const positions = [], coords = [], triangles = []
  function vertex([x, y, z]) {
    positions.push(x, y, z)
    coords.push(...uv(x, z))
    return positions.length / 3 - 1
  }
  function loft(rings, center) {
    const n = rings[0].length
    for (const [row, ring] of rings.entries()) {
      const start = positions.length / 3
      ring.forEach(vertex)
      if (!row) continue
      for (let i = 0; i < n; i++) {
        const a = start + i, b = start + (i + 1) % n
        triangles.push(a - n, a, b, a - n, b, b - n)
      }
    }
    const top = vertex(center)
    for (let i = 0; i < n; i++) triangles.push(top, top - n + (i + 1) % n, top - n + i)
  }
  build(loft)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  return geo
}

function rounded(x, z, w, d, radius, height, steps = 3) {
  const ring = []
  for (let corner = 0; corner < 4; corner++) {
    const cx = x + (corner === 0 || corner === 3 ? 1 : -1) * (w / 2 - radius)
    const cz = z + (corner < 2 ? 1 : -1) * (d / 2 - radius)
    for (let i = 0; i <= steps; i++) {
      const angle = (corner + i / steps) * Math.PI / 2
      const pz = cz + Math.sin(angle) * radius
      ring.push([cx + Math.cos(angle) * radius, height(pz), pz])
    }
  }
  return ring
}

const keys = []
function row(line, start, labels) {
  let pos = start
  for (const value of labels) {
    const [label, units = 1, rows = 1] = Array.isArray(value) ? value : [value]
    const x = (pos + units / 2 - 11.25) * 24.5
    const z = (line + rows / 2 - 3) * 25.3
    if (label !== null) keys.push({ label, x, z, w: units * 24.5 - 3.8, d: rows * 25.3 - 3.8 })
    pos += units
  }
}
row(0, 0, [['esc', 1.5], ...Array.from({ length: 12 }, (_, i) => 'F' + (i + 1)), ['touch', 1.5]])
row(1, 0, ['~\n`', '!\n1', '@\n2', '#\n3', '$\n4', '%\n5', '^\n6', '&\n7', '*\n8', '(\n9', ')\n0', '_\n-', '+\n=', ['delete', 2]])
row(2, 0, [['tab', 1.5], ...'QWERTYUIOP', '{\n[', '}\n]', ['|\n\\', 1.5]])
row(3, 0, [['caps lock', 1.75], ...'ASDFGHJKL', ':\n;', '"\n\'', ['return', 2.25]])
row(4, 0, [['shift', 2.25], ...'ZXCVBNM', '<\n,', '>\n.', '?\n/', ['shift', 2.75]])
row(5, 0, ['fn', ['control', 1.25], ['option', 1.25], ['command', 1.5], ['', 5.5], ['command', 1.5], ['option', 1.25], ['control', 1.75]])
row(0, 15.25, ['F13', 'F14', 'F15', [null, 0.25], 'F16', 'F17', 'F18', 'F19'])
row(1, 15.25, ['help', 'home', 'page\nup', [null, 0.25], 'clear', '=', '/', '×'])
row(2, 15.25, ['delete', 'end', 'page\ndown', [null, 0.25], '7', '8', '9', '−'])
row(3, 18.5, ['4', '5', '6', '+'])
row(4, 16.25, ['↑'])
row(4, 18.5, ['1', '2', '3', ['enter', 1, 2]])
row(5, 15.25, ['←', '↓', '→'])
row(5, 18.5, [['0', 2], '.'])

const keyboardUV = (x, z) => [0.5 + x / width, 0.5 - z / depth]
const frame = geometry((loft) => {
  const rim = (inset, y) => rounded(0, 0, width - 2 * inset, depth - 2 * inset, 13 - inset, y, 8)
  loft([rim(5, () => 0.6), rim(2, () => 1.5), rim(0, () => 3), rim(0, (z) => deck(z) - 0.9),
    rim(0.9, deck), rim(2, deck)], [0, deck(0), 0])
}, keyboardUV)

const caps = geometry((loft) => {
  for (const { x, z, w, d } of keys) {
    const ring = (inset, y) => rounded(x, z, w - 2 * inset, d - 2 * inset, 4 - inset, (v) => deck(v) + y)
    loft([ring(0, -0.4), ring(0.15, 2.5), ring(0.6, 3.2), ring(1.3, 3.5)], [x, deck(z) + 3.35, z])
  }
}, keyboardUV)

// Draw the media controls instead of relying on the host's emoji font.
function functionIcon(g, n, x, z) {
  g.save()
  g.translate(x, z)
  g.lineWidth = 0.7
  g.lineCap = 'round'
  g.strokeStyle = '#fff'
  const stroke = (path) => g.stroke(new Path2D(path))
  if (n <= 2) {
    if (n === 1) g.scale(0.78, 0.78)
    g.beginPath()
    g.arc(0, 0, 2.3, 0, Math.PI * 2)
    g.stroke()
    for (let i = 0; i < 8; i++) {
      stroke('M0 3.6V4.3')
      g.rotate(Math.PI / 4)
    }
  } else if (n === 3) {
    stroke('M-5 -3H5V3H-5Z M-5 -1H5 M-1 -1V3')
  } else if (n === 4) {
    g.beginPath()
    g.arc(-0.8, -0.8, 2.7, 0, Math.PI * 2)
    g.stroke()
    stroke('M1.2 1.2L3.8 3.8')
  } else if (n === 5) {
    stroke('M-1.5 0V-2.5a1.5 1.5 0 0 1 3 0V0a1.5 1.5 0 0 1 -3 0 M-3 0a3 3 0 0 0 6 0 M0 3V4.5')
  } else if (n === 6) {
    stroke('M0 -3.7A3.7 3.7 0 1 0 3.7 0Q-0.6 0.6 0 -3.7Z')
  } else if (n <= 9) {
    if (n === 7) g.scale(-1, 1)
    g.fill(new Path2D('M-4 -3V3L0.5 0Z'))
    if (n === 8) {
      g.fillRect(1, -3, 1, 6)
      g.fillRect(3, -3, 1, 6)
    } else g.fill(new Path2D('M0 -3V3L4.5 0Z'))
  } else {
    g.fill(new Path2D('M-4 -1.4H-2L0 -3.5V3.5L-2 1.4H-4Z'))
    if (n === 10) stroke('M1 -1.5L4 1.5 M1 1.5L4 -1.5')
    if (n > 10) stroke('M1.3 -1.8Q3 0 1.3 1.8')
    if (n === 12) stroke('M2.9 -3Q5.5 0 2.9 3')
  }
  g.restore()
}

function keyboardMap(legends) {
  const size = legends ? 2048 : 1024
  return surface(size, size * 19 / 64, (g) => {
    g.scale(g.canvas.width / width, g.canvas.height / depth)
    g.translate(width / 2, depth / 2)
    g.fillStyle = legends ? '#101014' : '#f5f6fb'
    g.fillRect(-width / 2, -depth / 2, width, depth)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const text = (s, x, z, size) => {
      g.font = '500 ' + size + 'px Arial, "Segoe UI Symbol", sans-serif'
      g.fillText(s, x, z)
    }
    for (const { label, x, z, w, d } of keys) {
      const inset = legends ? 0.6 : -0.7
      g.fillStyle = legends ? '#303136' : '#37383c'
      g.beginPath()
      g.roundRect(x - w / 2 + inset, z - d / 2 + inset, w - inset * 2, d - inset * 2, 4 - inset)
      g.fill()
      if (!legends) continue
      g.fillStyle = '#ffffff'
      if (label === 'touch') {
        const ring = g.createRadialGradient(x, z, 0, x, z, 8)
        ring.addColorStop(0, '#151619')
        ring.addColorStop(0.8, '#202125')
        ring.addColorStop(0.89, '#b1b4bc')
        ring.addColorStop(1, '#111114')
        g.fillStyle = ring
        g.beginPath()
        g.arc(x, z, 8, 0, Math.PI * 2)
        g.fill()
      } else if (label.includes('\n')) {
        const [a, b] = label.split('\n')
        text(a, x, z - 4.3, 6.9)
        text(b, x, z + 4.3, 7.6)
      } else if (/^F\d+$/.test(label)) {
        const n = Number(label.slice(1))
        if (n <= 12) functionIcon(g, n, x, z - 3.3)
        text(label, x, z + (n <= 12 ? 5.4 : 0), 5.3)
      } else if (label.length > 1) {
        const symbol = { command: '⌘', option: '⌥', control: '⌃', return: '↵' }[label]
        if (symbol) text(symbol, x + w / 2 - 7, z - 4, 8)
        text(label, x, z + d / 2 - 5.8, 5.1)
        if (label === 'caps lock') {
          g.fillStyle = '#858789'
          g.beginPath()
          g.arc(x - w / 2 + 5, z - 5, 1.2, 0, Math.PI * 2)
          g.fill()
        }
      } else {
        text(label, x, z + 0.5, 8.2)
        if (label === 'F' || label === 'J') {
          g.fillStyle = '#727478'
          g.fillRect(x - 2.5, z + 7.2, 5, 0.7)
        }
      }
    }
  })
}
const silver = { color: '#e2e5eb', roughness: 0.33, metalness: 0.52 }
const plateMap = keyboardMap(false)
const labels = keyboardMap(true)

// A continuous touch surface rolls over the metal skirt. At each section the
// seam dips toward both ends and rises along the flanks of the mouse.
function mouseShell(profile) {
  const power = (v) => Math.sign(v) * Math.abs(v) ** 0.72
  return geometry((loft) => {
    const rings = profile.map(([r, y, dip]) => Array.from({ length: 64 }, (_, i) => {
      const t = i * Math.PI / 32
      const z = power(Math.sin(t)) * r
      const x = power(Math.cos(t)) * r * (1 - 0.045 * z)
      return [x * 38, y - dip * z * z, z * 63]
    }))
    loft(rings, [0, profile.at(-1)[1], 0])
  }, (x, z) => [0.5 + x / 80, 0.5 - z / 132])
}
const skirt = mouseShell([[0.73, 0.6, 0], [0.83, 1.7, 0], [0.93, 5.8, 1], [0.98, 13.8, 8]])
const seam = mouseShell([[0.978, 13.7, 8], [0.982, 14.9, 8]])
const glass = mouseShell([[0.988, 14.7, 8], [1, 16.5, 8], [0.991, 18, 8], [0.95, 20.5, 8],
  [0.85, 23.6, 8], [0.7, 26.2, 8], [0.52, 28, 8], [0.34, 29.2, 8], [0.16, 29.8, 8], [0.05, 30, 8]])

// Soft contact is local to the desk, out of range of the floor AO pass.
function contact(w, d, r) {
  return surface(512, 256, (g) => {
    g.scale(512 / w, 256 / d)
    for (let i = 0; i < 12; i++) {
      g.beginPath()
      g.roundRect(i, i, w - 2 * i, d - 2 * i, r)
      g.fillStyle = 'rgba(0,0,0,0.09)'
      g.fill()
    }
  })
}
const keyShadow = contact(588, 188, 16)
const mouseShadow = contact(90, 142, 44)

function Shadow({ w, d, map }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.25, 0]} raycast={() => null}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} />
    </mesh>
  )
}

export function DeskPeripherals({ logo }) {
  const mouseMap = useMemo(() => surface(256, 422, (g) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 256, 422)
    g.globalAlpha = 0.55
    g.drawImage(logo.image, 101, 267, 54, 59)
  }), [logo])
  return (
    <>
      <group position={[0, 0, 0.12]} scale={scale}>
        <Shadow w={588} d={188} map={keyShadow} />
        <mesh geometry={frame} castShadow receiveShadow>
          <meshStandardMaterial {...silver} map={plateMap} />
        </mesh>
        <mesh geometry={caps} castShadow receiveShadow>
          <meshStandardMaterial map={labels} roughness={0.55} emissive="#ffffff" emissiveMap={labels} emissiveIntensity={0.26} />
        </mesh>
      </group>
      <group position={[0.45, 0, 0.14]} scale={scale}>
        <Shadow w={90} d={142} map={mouseShadow} />
        <mesh geometry={skirt} castShadow receiveShadow>
          <meshStandardMaterial {...silver} />
        </mesh>
        <mesh geometry={seam} receiveShadow>
          <meshStandardMaterial color="#42434a" roughness={0.45} />
        </mesh>
        <mesh geometry={glass} castShadow receiveShadow>
          <meshPhysicalMaterial map={mouseMap} color="#f8fbff" roughness={0.21} clearcoat={1} clearcoatRoughness={0.085} />
        </mesh>
      </group>
    </>
  )
}
