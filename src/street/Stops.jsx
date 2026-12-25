import React, { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GEM, gemMaterial, gemParts, haloMaterial } from '../scene/gem'
import { STOPS, crystalAt } from './stops'

// The office's crystals, over the places that have a story. Built with the
// rest of the scene (Street.jsx), so that they are ready with it.
export function buildCrystals() {
  const group = new THREE.Group()
  for (const stop of STOPS) {
    const one = new THREE.Group()
    one.position.set(...crystalAt(stop))
    one.add(new THREE.Mesh(gemParts().halo, haloMaterial()), new THREE.Mesh(gemParts().crystal, gemMaterial()))
    one.children.forEach((mesh, i) => { mesh.renderOrder = 11 + i }) // after the sky
    group.add(one)
  }
  return group
}

const at = new THREE.Vector3()

// Turns them, and keeps a button of the page over each: `tags` holds the elements.
// Before the school and the palace (`north`) theirs hang by the buildings themselves.
export function Crystals({ group, tags, shown, open, north }) {
  const { camera, size } = useThree()
  const time = useRef(0)
  const homes = useMemo(() => STOPS.map((stop) => (north && stop.there ? stop.there.crystal : crystalAt(stop))), [north])
  const reach = north ? 130 : 70 // metres from which they are seen
  useFrame((_, delta) => {
    time.current += Math.min(delta, 0.1)
    camera.updateMatrixWorld()
    group.children.forEach((one, i) => {
      const tag = tags.current[i], id = STOPS[i].id
      const away = at.set(...homes[i]).distanceTo(camera.position)
      const pixel = 2 * away * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / size.height
      const hover = tag?.matches(':hover, :focus-visible')
      const height = THREE.MathUtils.clamp(40 * pixel, 0.05, 0.62) * (hover ? 1.25 : 1)
      const [halo, crystal] = one.children
      one.scale.setScalar(height / GEM)
      one.position.set(homes[i][0], homes[i][1] + Math.sin(time.current * 1.75 + i) * 0.1 * height, homes[i][2])
      crystal.rotation.y = time.current * 0.6 + i
      halo.quaternion.copy(camera.quaternion)
      const seen = !shown || open === id ? 0 : THREE.MathUtils.clamp((reach - away) / 20, 0, 1)
      crystal.material.uniforms.opacity.value = 0.97 * seen
      crystal.material.uniforms.gain.value = hover ? 2 : 1.35
      halo.material.uniforms.opacity.value = seen
      halo.material.uniforms.gain.value = (hover ? 1 : 0.6) * seen
      if (!tag) return
      at.project(camera)
      const front = seen > 0.3 && at.z < 1 && Math.abs(at.x) < 1 && Math.abs(at.y) < 1
      tag.style.visibility = front ? '' : 'hidden'
      if (front) tag.style.transform = `translate(${((at.x + 1) / 2 * size.width).toFixed(1)}px, ${((1 - at.y) / 2 * size.height).toFixed(1)}px)`
    })
  })
  return null
}

export function Panel({ story, sources, lang, words, onClose }) {
  const box = useRef(), { kicker, title, body } = story[lang]
  useEffect(() => { box.current.focus({ preventScroll: true }) }, [story])
  return (
    <aside className="panel" ref={box} tabIndex={-1} aria-labelledby="panel-title" key={story.id}>
      <button type="button" className="close" onClick={onClose} aria-label={words.close}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
      <p className="kicker">{kicker}</p>
      <h2 id="panel-title">{title}</h2>
      <p>{body}</p>
      <p className="from">{words.sources}{story.sources.map((s) => <a key={s} href={sources[s].href} target="_blank" rel="noreferrer">{sources[s][lang]}</a>)}</p>
    </aside>
  )
}
