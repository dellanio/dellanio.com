import React, { useMemo } from 'react'
import * as THREE from 'three'
import { surfaceMaps, finish, metricBox } from './render/surfaces'

// Varnished wood for the window, its shutters and the small boxes and frames:
// one shared material per tone, with the grain along each board and never the same piece
// of it twice.
const tones = { varnish: 'wood', walnut: 'wood', oak: 'desk' }
const tints = { varnish: '#ffffff', walnut: '#cdb8a0', oak: new THREE.Color(0.68, 0.72, 0.84) }
const made = {}
function material(tone) {
  if (!made[tone]) {
    const { map, relief } = surfaceMaps(tones[tone], tone === 'oak' ? [0.6, 1.1] : [1, 2])
    finish((made[tone] = new THREE.MeshStandardMaterial({ color: tints[tone] })), { map, normalMap: relief, roughness: 0.9, normalScale: 1.4 }, { OFFICE_RELIEF: '' })
  }
  return made[tone]
}

let boards = 0
export function Wood({ size, tone = 'varnish', ...props }) {
  const geometry = useMemo(() => {
    const n = ++boards
    return metricBox(size, { grain: true, shift: [(n * 0.618) % 1, (n * 0.271) % 1] })
  }, size)
  return <mesh castShadow receiveShadow geometry={geometry} material={material(tone)} {...props} />
}
