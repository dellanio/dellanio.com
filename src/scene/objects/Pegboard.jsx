import React, { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Box, Cyl, Hotspot, Morph } from '../primitives'
import { LAYOUT } from '../layout'
import { sketchTexture } from '../textures'
import { canvasMap, reflections } from './sideboardFinish'

const chrome = { color: '#d5d2cb', metalness: 0.83, roughness: 0.28, envMap: reflections }
const black = { color: '#27292e', metalness: 0.42, roughness: 0.48, envMap: reflections }
const graphite = { color: '#42454c', metalness: 0.53, roughness: 0.31, envMap: reflections }
const leather = { color: '#28292e', roughness: 0.64, envMap: reflections }
const face = [Math.PI / 2, 0, 0]
const sides = [-1, 1]
const red = '#db3028'
const teal = '#077f85'
const gold = '#ffbb2f'

function Wire({ points, r = 0.004, mat = black, closed = false }) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed)
  return (
    <mesh castShadow receiveShadow>
      <tubeGeometry args={[path, points.length * 5, r, 8, closed]} />
      <meshStandardMaterial {...mat} />
    </mesh>
  )
}

// Each cell has a square perimeter, bevel and a recessed cylindrical bore.
// Shared vertices around each ring give the interior a continuous highlight.
function makeCell() {
  const positions = [], colors = [], indices = []
  const n = 16
  function ring(radius, z, color) {
    const c = new THREE.Color(color)
    const start = positions.length / 3
    for (let i = 0; i < n; i++) {
      const a = i * 2 * Math.PI / n
      const x = Math.cos(a), y = Math.sin(a)
      const r = radius ?? 0.03 / Math.max(Math.abs(x), Math.abs(y))
      positions.push(x * r, y * r, z)
      colors.push(c.r, c.g, c.b)
      if (start) {
        const k = start + i, l = start + (i + 1) % n
        indices.push(k - n, l - n, k, k, l - n, l)
      }
    }
  }
  ring(null, 0, '#f5eee0')
  ring(0.0085, 0, '#f5eee0')
  ring(0.0073, -0.001, '#c9b598')
  ring(0.0073, -0.004, '#544437')
  ring(0.0073, -0.012, '#35291e')
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function Perforations() {
  const ref = useRef()
  const cell = useMemo(makeCell, [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    for (let i = 0; i < 378; i++) {
      ref.current.setMatrixAt(i, m.makeTranslation((i % 14 - 6.5) * 0.06, (Math.floor(i / 14) - 13) * 0.06, 0))
    }
    ref.current.instanceMatrix.needsUpdate = true
  }, [])
  return (
    <instancedMesh ref={ref} args={[cell, undefined, 378]} receiveShadow raycast={() => null}>
      <meshStandardMaterial vertexColors roughness={0.88} />
    </instancedMesh>
  )
}

const oak = {
  roughness: 0.58,
  map: canvasMap(512, 64, g => {
    g.fillStyle = '#e8c497'
    g.fillRect(0, 0, 512, 64)
    for (let y = 0; y < 64; y++) {
      g.strokeStyle = y % 3 ? '#85491f20' : '#fff1ce52'
      g.beginPath()
      g.moveTo(0, y)
      g.quadraticCurveTo(180, y + 3 * Math.sin(y * 0.5), 512, y + 2)
      g.stroke()
    }
  }),
}

function Frame() {
  return (
    <>
      <Perforations />
      {/* The wall trim projects 30 mm. Relieve the backing just at its height. */}
      {[[0.345, 0.93, -0.026], [-0.498, 0.636, -0.026], [-0.15, 0.06, -0.016]].map(([y, h, back]) => (
        <Box key={y} position={[0, y, (back - 0.012) / 2]} size={[0.85, h, -0.012 - back]} color="#392e27" />
      ))}
      {sides.map(s => (
        <group key={s}>
          <Box size={[0.9, 0.02, 0.031]} radius={0.003} position={[0, s * 0.84, -0.01]} mat={oak} />
          <Box size={[1.66, 0.02, 0.022]} radius={0.003} rotation={[0, 0, Math.PI / 2]} position={[s * 0.44, 0, -0.0055]} mat={oak} />
          <Box size={[0.86, 0.02, 0.014]} position={[0, s * 0.82, -0.007]} color="#f5eee0" />
          <Box size={[0.01, 1.62, 0.014]} position={[s * 0.425, 0, -0.007]} color="#f5eee0" />
          {sides.map(t => (
            <group key={t} position={[s * 0.39, t * 0.78, 0]}>
              <Cyl r={0.013} h={0.022} position={[0, 0, -0.037]} rotation={face} mat={chrome} />
              <Cyl r={0.01} h={0.006} position={[0, 0, 0.003]} rotation={face} mat={graphite} />
              <Cyl r={0.009} h={0.004} position={[0, 0, 0.007]} rotation={face} mat={chrome} />
            </group>
          ))}
        </group>
      ))}
    </>
  )
}

const softEdge = canvasMap(256, 256, g => {
  g.filter = 'blur(10px)'
  g.fillStyle = '#301e10'
  g.fillRect(24, 24, 208, 208)
})

function Shade({ w, h, position, opacity = 0.32 }) {
  return (
    <mesh position={position} raycast={() => null}>
      <planeGeometry args={[w * 1.23, h * 1.23]} />
      <meshBasicMaterial map={softEdge} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  )
}

function Pin({ position, color }) {
  const mat = { color, roughness: 0.25 }
  return (
    <group position={position} rotation={[0.18, 0.23, 0]}>
      <Cyl r={0.009} h={0.004} rotation={face} mat={mat} />
      <Cyl r={0.0045} h={0.014} rotation={face} position={[0, 0, 0.007]} mat={mat} />
      <Cyl r={0.007} rTop={0.006} h={0.007} rotation={face} position={[0, 0, 0.015]} mat={mat} />
    </group>
  )
}

function Paper({ w, h, x = 0, y = 0, z = 0.003, angle, map, color, children }) {
  const geo = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(w, h, 16, 14)
    const { position, uv } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), v = uv.getY(i)
      const lift = (1 - v) ** 3 * (0.016 + 0.035 * u ** 5) + 0.03 * Math.max(0, 3 * (v - u) - 2) ** 2
      position.setZ(i, h * lift)
    }
    geometry.computeVertexNormals()
    return geometry
  }, [w, h])
  return (
    <group position={[x, y, 0]} rotation={[0, 0, angle * Math.PI / 180]}>
      <Shade w={w} h={h} position={[-0.005, -0.008, 0.0006]} opacity={0.48} />
      <mesh geometry={geo} position={[0, 0, z]} castShadow receiveShadow>
        <meshStandardMaterial map={map} color={color} side={THREE.DoubleSide} roughness={0.88} />
      </mesh>
      {children}
    </group>
  )
}

// Print the picture and the white border on one surface so they curl together.
const street = canvasMap(400, 540, g => {
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 400, 540)
  new THREE.ImageLoader().load('/textures/recife_day.jpg', photo => {
    const { width: w, height: h } = photo
    g.filter = 'contrast(1.13) saturate(1.2)'
    g.drawImage(photo, w * 0.47, h * 0.16, w * 0.3, h * 0.62, 20, 26, 360, 440)
    street.needsUpdate = true
  })
})

function Papers() {
  return (
    <>
      <Paper w={0.42} h={0.33} x={-0.13} y={0.55} angle={-2} map={sketchTexture('facade')}>
        <group position={[0, 0.158, 0.01]}>
          <Box size={[0.074, 0.018, 0.014]} radius={0.004} mat={graphite} />
          <Box size={[0.072, 0.005, 0.005]} position={[0, -0.005, 0.006]} mat={chrome} />
          <Box size={[0.024, 0.035, 0.006]} position={[0, 0.019, -0.004]} mat={chrome} />
          <Cyl r={0.017} h={0.012} position={[0, 0.041, 0]} mat={graphite} rotation={face} />
          <mesh position={[0, 0.041, 0.006]} castShadow>
            <torusGeometry args={[0.012, 0.003, 8, 24]} />
            <meshStandardMaterial {...chrome} />
          </mesh>
          <Cyl r={0.004} h={0.018} position={[0, 0.041, 0]} mat={chrome} rotation={face} />
        </group>
      </Paper>
      <Paper w={0.2} h={0.27} x={0.264} y={0.56} angle={-3} map={street}>
        <Pin position={[0, 0.122, 0.004]} color={red} />
      </Paper>
      <Paper w={0.091} h={0.093} x={0.31} y={0.411} angle={5} color="#ffe66c" z={0.018} />
      <Paper w={0.25} h={0.295} x={-0.2} y={0.06} angle={3} map={sketchTexture('templates')}>
        <Box size={[0.091, 0.031, 0.001]} position={[0, 0.147, 0.004]} color="#146568" />
      </Paper>
      <Paper w={0.17} h={0.2} x={-0.042} y={-0.21} angle={-4} map={sketchTexture('church')}>
        <Pin position={[0, 0.083, 0.004]} color="#138256" />
      </Paper>
      {[red, gold, teal].map((color, i) => (
        <Pin key={color} position={[-0.185 + [0, -0.016, 0.012][i], -0.185 - i * 0.022, 0.002]} color={color} />
      ))}
    </>
  )
}


// Hooks enter on the 60 mm grid. The raised tips sit in front of each load.
function Hook({ x, y, depth = 0.04, drop = 0.058 }) {
  return (
    <Wire points={[[x, y, -0.006], [x, y, 0.01], [x, y - drop + 0.008, 0.013], [x, y - drop, 0.021],
      [x, y - drop, depth], [x, y - drop + 0.009, depth + 0.009], [x, y - drop + 0.039, depth + 0.012]]} />
  )
}

function Headphones() {
  return (
    <group position={[0.24, 0.055, 0]}>
      <Shade w={0.078} h={0.13} position={[-0.144, -0.085, 0.001]} />
      <Shade w={0.078} h={0.13} position={[0.094, -0.085, 0.001]} />
      <Wire points={[[-0.03, 0.092, 0.011], [0, 0.092, 0.011], [0.03, 0.092, 0.011]]} />
      {[0.012, 0.015].map((r, i) => (
        <mesh key={r} position={[0, 0, 0.054]} rotation={[0, 0, i * 0.55]} castShadow receiveShadow>
          <torusGeometry args={[0.113, r, 14, 40, Math.PI - i * 1.1]} />
          <meshStandardMaterial {...(i ? leather : graphite)} />
        </mesh>
      ))}
      {sides.map(s => (
        <group key={s}>
          <Hook x={s * 0.03} y={0.185} depth={0.072} drop={0.095} />
          <Cyl r={0.013} h={0.017} mat={chrome} position={[s * 0.113, 0, 0.054]} />
          <Cyl r={0.007} h={0.024} mat={graphite} position={[s * 0.113, -0.017, 0.054]} />
          <group position={[s * 0.113, -0.085, 0.054]} rotation={[0, 0.34, s * 0.13]}>
            <Wire r={0.0055} mat={chrome} points={[[0.019*s, 0, -0.04], [0.019*s, 0.04, -0.031],
              [0, 0.064, 0], [0.019*s, 0.04, 0.031], [0.019*s, 0, 0.04]]} />
            <group rotation={[0, 0, -s * Math.PI / 2]} scale={[1.24, 1, 1]}>
              <Cyl r={0.043} rTop={0.04} h={0.025} seg={36} mat={graphite} position={[0, 0.009, 0]} />
              <Cyl r={0.036} h={0.003} seg={36} mat={chrome} position={[0, 0.022, 0]} />
              <Cyl r={0.035} rTop={0.031} h={0.007} seg={36} mat={black} position={[0, 0.026, 0]} />
              <Cyl r={0.043} h={0.006} mat={black} position={[0, -0.006, 0]} />
              <mesh rotation={face} position={[0, -0.022, 0]} castShadow receiveShadow>
                <torusGeometry args={[0.032, 0.014, 16, 40]} />
                <meshStandardMaterial {...leather} />
              </mesh>
            </group>
          </group>
        </group>
      ))}
    </group>
  )
}

const braid = canvasMap(128, 32, g => {
  g.fillStyle = '#181b21'
  g.fillRect(0, 0, 128, 32)
  g.lineWidth = 2.5
  for (let j = 0; j < 4; j++) {
    for (let i = -1; i < 17; i++) {
      g.beginPath()
      g.moveTo(i * 8, j * 8)
      g.lineTo(i * 8 + (j % 2 ? -8 : 8), j * 8 + 8)
      g.strokeStyle = i % 2 ? '#888785' : '#545860'
      g.stroke()
    }
  }
})
braid.wrapS = THREE.RepeatWrapping
braid.repeat.x = 7
const fabric = { map: braid, roughness: 0.83 }

const badge = canvasMap(320, 480, g => {
  g.fillStyle = '#fffefa'
  g.fillRect(0, 0, 320, 480)
  function triangle(color, x, y, b, c) {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(b, y)
    g.lineTo(x, c)
    g.fill()
  }
  triangle('#5cc2be', 0, 0, 78, 97)
  triangle('#192a4b', 0, 480, 380, 340)
  triangle('#358a92', 320, 480, -110, 295)
  triangle('#243854', 320, 480, -60, 314)
  g.fillStyle = '#101d32'
  g.textAlign = 'center'
  g.font = 'bold 47px Arial'
  g.fillText('DELLANIO', 160, 175)
  g.font = 'bold 27px Arial'
  g.fillText('ENGENHARIA DE', 160, 244)
  g.fillText('SOFTWARE & IA', 160, 279)
})

function Cords() {
  return (
    <>
      <Hook x={0.03} y={0.36} />
      <Wire r={0.0042} mat={fabric} closed points={[
        [0.034, 0.057, 0.025], [0.008, 0.239, 0.023], [0.014, 0.296, 0.025],
        [0.03, 0.308, 0.027], [0.047, 0.295, 0.026], [0.056, 0.219, 0.02],
        [0.054, 0.138, 0.02], [0.039, 0.129, 0.015], [0.019, 0.193, 0.016],
        [0.016, 0.284, 0.017], [0.03, 0.307, 0.036], [0.047, 0.255, 0.037], [0.038, 0.064, 0.034],
      ]} />
      <Cyl r={0.008} h={0.017} position={[0.036, 0.061, 0.029]} mat={chrome} />
      <mesh position={[0.036, 0.046, 0.029]} castShadow>
        <torusGeometry args={[0.008, 0.0018, 6, 16]} />
        <meshStandardMaterial {...chrome} />
      </mesh>
      <group position={[0.035, -0.04, 0]} rotation={[0, 0, 0.036]}>
        <Shade position={[-0.01, -0.012, 0.001]} w={0.083} h={0.126} />
        <Box size={[0.083, 0.125, 0.005]} mat={{ map: badge }} position={[0, 0, 0.026]} />
        <Box radius={0.001} size={[0.013, 0.028, 0.005]} mat={chrome} position={[0, 0.068, 0.031]} />
      </group>
      <Hook x={-0.27} y={-0.12} depth={0.05} />
      <group position={[-0.27, -0.24, 0.028]}>
        {[-1, 0, 1].map(i => (
          <Wire key={i} mat={fabric} r={0.0046} closed points={Array.from({ length: 16 }, (_, j) => {
            const a = j * Math.PI / 8
            return [0.049 * Math.cos(a) + 0.003 * i, 0.065 * Math.sin(a) + 0.003 * i, 0.009 * i]
          })} />
        ))}
        {sides.map(s => (
          <group key={s}>
            <Wire r={0.004} mat={fabric} points={[[s*0.037, 0.044, 0.01], [s*0.054, 0.02, 0.008], [s*0.055, -0.029, 0.007], [s*0.048, -0.079, 0.005]]} />
            <group position={[s*0.048, -0.089, 0.005]} rotation={[0, 0, -s * 0.12]}>
              <Box size={[s < 0 ? 0.022 : 0.014, 0.028, 0.012]} radius={0.002} mat={black} />
              <Box size={[s < 0 ? 0.018 : 0.01, 0.017, 0.006]} position={[0, -0.022, 0]} mat={chrome} />
              {s < 0 && sides.map(i => <Box key={i} size={[0.003, 0.003, 0.001]} position={[i * 0.004, -0.022, 0.003]} mat={black} />)}
            </group>
          </group>
        ))}
      </group>
    </>
  )
}

const flecks = canvasMap(256, 256, g => {
  const pixels = g.createImageData(256, 256)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = 204 + ((Math.imul(i, 2654435761) >>> 24) % 52)
    pixels.data.set([v, v, v, 255], i)
  }
  g.putImageData(pixels, 0, 0)
})

function Notebook() {
  const cover = { color: '#304871', map: flecks, roughness: 0.76, envMap: reflections }
  return (
    <group position={[0.21, -0.42, 0]}>
      <Shade w={0.245} h={0.32} position={[-0.008, -0.013, 0.001]} opacity={0.46} />
      <group position={[0, 0, 0.025]} rotation={[-0.04, 0, 0.018]}>
        <Box size={[0.23, 0.31, 0.022]} color="#e7decb" radius={0.004} />
        {sides.map(s => (
          <Box key={s} size={[0.24, 0.32, 0.006]} mat={cover} radius={0.003} position={[0, 0, s * 0.013]} />
        ))}
        <Box size={[0.015, 0.32, 0.033]} radius={0.007} position={[-0.113, 0, 0]} mat={cover} />
        <Box size={[0.012, 0.324, 0.003]} position={[0.078, 0, 0.017]} radius={0.001} color="#111d36" />
        <Box size={[0.009, 0.055, 0.002]} position={[-0.097, -0.181, 0.003]} rotation={[0, 0, -0.1]} mat={cover} />
      </group>
      {sides.map(s => (
        <Wire key={s} points={[
          [0.12*s, -0.12, -0.006], [0.12*s, -0.155, 0.004], [0.09*s, -0.165, 0.018],
          [0.09*s, -0.164, 0.056], [0.09*s, -0.15, 0.06], [0.09*s, -0.049, 0.06],
          [0.1*s, -0.036, 0.06], [0.136*s, -0.036, 0.054], [0.14*s, -0.034, 0.033],
          [0.12*s, 0, 0.002], [0.12*s, 0, -0.006],
        ]} />
      ))}
    </group>
  )
}

function Succulent() {
  const terracotta = { color: '#e58660', map: flecks, roughness: 0.92 }
  return (
    <group position={[-0.082, 0, 0.077]}>
      <Cyl r={0.044} rTop={0.059} h={0.09} position={[0, 0.045, 0]} mat={terracotta} />
      <Cyl r={0.061} rTop={0.063} h={0.026} position={[0, 0.088, 0]} mat={terracotta} />
      <Cyl r={0.056} h={0.003} position={[0, 0.101, 0]} color="#442f25" />
      {['#547348', '#789859', '#a8bc70'].map((color, row) => (
        Array.from({ length: 9 - row * 2 }, (_, i) => (
          <group key={row + '-' + i} rotation={[0, 2 * Math.PI * i / (9 - row * 2) + row, 0]} position={[0, 0.103 + 0.009 * row, 0]}>
            <group rotation={[1.25 - row * 0.44, 0, 0]}>
              <mesh position={[0, 0.035, 0]} scale={[0.019, 0.039, 0.012]} castShadow receiveShadow>
                <sphereGeometry args={[1, 10, 8]} />
                <meshStandardMaterial color={color} roughness={0.6} />
              </mesh>
              <Cyl r={0.012} rTop={0.001} h={0.02} position={[0, 0.07, 0]} seg={10} color={color} mat={{ roughness: 0.6 }} />
            </group>
          </group>
        ))
      ))}
    </group>
  )
}

const glaze = canvasMap(128, 128, g => {
  const gradient = g.createLinearGradient(0, 0, 0, 128)
  gradient.addColorStop(0, '#946549')
  gradient.addColorStop(0.18, '#41696a')
  gradient.addColorStop(0.54, '#529091')
  gradient.addColorStop(1, '#40342e')
  g.fillStyle = gradient
  g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 128; i += 3) {
    g.fillStyle = 'rgba(247,222,181,0.10)'
    g.fillRect(0, i, 128, 1)
  }
})

function Shelf() {
  return (
    <group position={[-0.15, -0.6, 0]}>
      <Shade w={0.33} h={0.12} position={[-0.023, -0.026, 0.001]} />
      <Box size={[0.35, 0.008, 0.15]} radius={0.003} position={[0, -0.004, 0.075]} mat={black} />
      <Box size={[0.35, 0.024, 0.007]} radius={0.003} position={[0, 0.004, 0.15]} mat={black} />
      <Box size={[0.35, 0.079, 0.008]} radius={0.003} position={[0, 0.032, 0.004]} mat={black} />
      {sides.map(s => <Cyl key={s} r={0.006} h={0.005} rotation={face} mat={chrome} position={[s * 0.12, 0.06, 0.009]} />)}
      <Succulent />
      <group position={[0.076, 0, 0.077]}>
        <Cyl r={0.048} rTop={0.051} h={0.108} position={[0, 0.054, 0]} mat={{ map: glaze, roughness: 0.24, envMap: reflections }} />
        <Cyl r={0.047} h={0.002} position={[0, 0.108, 0]} mat={black} />
        <mesh position={[0, 0.109, 0]} rotation={face} castShadow>
          <torusGeometry args={[0.049, 0.003, 8, 32]} />
          <meshStandardMaterial color="#986747" roughness={0.27} />
        </mesh>
        {[red, teal, gold, '#27292e'].map((color, i) => (
          <group key={color} position={[(i - 1.5) * 0.019, 0.107, i % 2 ? 0.006 : -0.008]} rotation={[i % 2 ? 0.08 : -0.12, 0, [0.23, 0.09, -0.04, -0.28][i]]}>
            <Cyl r={0.007} h={0.057} color={color} position={[0, 0.022, 0]} mat={{ roughness: 0.25 }} />
            <Cyl r={0.007} h={0.004} position={[0, 0.048, 0]} mat={chrome} />
            {i === 3 ? (
              <Cyl r={0.007} rTop={0.001} h={0.025} position={[0, 0.062, 0]} mat={chrome} />
            ) : (
              <Cyl r={0.008} h={0.032 - i * 0.005} color={color} position={[0, 0.066 - i * 0.0025, 0]} mat={{ roughness: 0.25 }} />
            )}
          </group>
        ))}
      </group>
    </group>
  )
}


export function Pegboard() {
  return (
    <Morph phase="day" delay={0.1} {...LAYOUT.pegboard}>
      <Hotspot id="templates" label="Templates" marker={[0, 1.01, 0.15]}>
        <group position={[0, 0, 0.048]}>
          <Frame />
          <Papers />
          <Headphones />
          <Cords />
          <Notebook />
          <Shelf />
        </group>
      </Hotspot>
    </Morph>
  )
}
