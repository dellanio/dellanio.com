import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { office } from '../scene/render/shading'
import { openStreet } from './assets'
import { prepare, settle } from './prepare'
import { dress } from './materials'
import { buildSky, buildEnvironment } from './sky'
import { buildWater } from './water'
import { buildPlants } from './plants'
import { sunDirection, sunLight } from './shading'
import { SCHOOL } from './walk'
import { STOPS } from './stops'
import { bringNorth } from './north'
import { StreetRenderer } from './StreetRenderer'
import { Visitor } from './Visitor'
import { Credits } from './Credits.jsx'
import { Crystals, Panel, buildCrystals } from './Stops.jsx'
import rua from '../../content/rua.json'
import { freeOnLeave } from '../street-link'

const SHADOW = { x: 74, y: 21, near: 1, far: 260 } // half width and height of the sun's view, and its depth

// Shadows are drawn around one place at a time: the row of houses, or the school and the tall palace.
function shine(sun, north) {
  const x = north ? 262 : 6, up = north ? 44 : SHADOW.y
  sun.target.position.set(x, 2, 6)
  sun.position.copy(sun.target.position).addScaledVector(sunDirection, 140)
  Object.assign(sun.shadow.camera, { left: -SHADOW.x, right: SHADOW.x, top: up, bottom: -SHADOW.y, near: SHADOW.near, far: SHADOW.far })
  sun.shadow.camera.updateProjectionMatrix()
  sun.updateMatrixWorld()
  sun.target.updateMatrixWorld()
  office.oSunSoft.value.set(0.0105, 2 * SHADOW.x, up + SHADOW.y, SHADOW.far - SHADOW.near)
}

function build(assets, tier, gl) {
  const root = new THREE.Group()
  for (const name of Object.keys(assets.scenes)) root.add(dress(assets.scenes[name], name, assets))
  if (tier === 'low') root.traverse((o) => { if (o.material?.defines?.STREET_WIRE === '') o.material.transparent = true }) // see shading.js
  const plants = buildPlants(tier)
  const water = buildWater(assets, tier !== 'low'), sky = buildSky(assets)
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(1, sunLight.y / sunLight.x, sunLight.z / sunLight.x), sunLight.x)
  shine(sun, false)
  sun.castShadow = true
  sun.shadow.mapSize.set(...{ low: [2048, 1024], medium: [4096, 2048], high: [Math.min(8192, gl.capabilities.maxTextureSize), 2048] }[tier])
  sun.shadow.bias = -0.00006
  sun.shadow.normalBias = 0.035
  const crystals = buildCrystals()
  root.add(plants.group, water, sky, crystals, sun, sun.target)
  return { root, water, sky, sun, assets, crystals, trees: plants.make, unmirrored: [...plants.unmirrored, crystals], environment: buildEnvironment(gl, assets) }
}

function World({ files, tier, stage, onStep, onReady, onError, ...stops }) {
  const { gl, scene, camera } = useThree()
  const [world, setWorld] = useState(null)
  useEffect(() => {
    let gone = false
    gl.debug.checkShaderErrors = import.meta.env.DEV // reading the logs stalls the first frame of each material
    ;(async () => {
      const assets = await openStreet(files)
      const ready = await prepare({ gl, scene, camera, tier, assets, build: () => build(assets, tier, gl), onStep: (share) => gone || onStep(share * 0.95) })
      if (gone) return
      stage.current = { gl, scene, camera, tier, world: ready }
      setWorld(ready)
      await settle(gl)
      if (!gone) onReady()
    })().catch((e) => gone || onError(e))
    return () => { gone = true }
  }, [gl, scene, camera, files, tier, stage, onStep, onReady, onError])
  return world ? <><Crystals group={world.crystals} {...stops} /><StreetRenderer tier={tier} world={world} /></> : <Wait />
}

// Keeps the canvas from drawing by itself while the scene is prepared.
function Wait() {
  useFrame(() => {}, 1)
  return null
}

// Walks for as long as it is held; one step for whoever presses it with the keyboard.
function Arrow({ sign, label, visit, end }) {
  const hold = (on) => (e) => {
    if (on) e.currentTarget.setPointerCapture(e.pointerId)
    visit.current?.hold('button', 'side', sign, on)
  }
  return (
    <button type="button" className="arrow" aria-label={label} title={label} aria-disabled={end}
      onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)} onLostPointerCapture={hold(false)}
      onContextMenu={(e) => e.preventDefault()} onClick={(e) => e.detail === 0 && visit.current?.roll('side', sign, 3)}>
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={sign > 0 ? 'M5 12h14M13 6l6 6-6 6' : 'M19 12H5M11 6l-6 6 6 6'} />
      </svg>
    </button>
  )
}

// `onReady` hears that the scene can be seen, and answers when the drawing that
// covers it is gone; only then come the buttons.
export function Street({ files, tier, lang, words, start, onStep, onReady, onError }) {
  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState(start === 'calcada' ? 'street' : 'bank')
  const [end, setEnd] = useState(0) // of the line
  const [walked, setWalked] = useState(false)
  const [story, setStory] = useState(null) // the panel that is open
  const tags = useRef([])
  const visit = useRef(null), veil = useRef(null), stage = useRef(null), telling = useRef(null)
  const [north, setNorth] = useState(false) // at the school, not at the houses
  const first = useRef(place).current
  const show = useMemo(() => () => onReady().then(() => setOpen(true)), [onReady])
  const walk = useMemo(() => () => { setWalked(true); setStory(null) }, [])
  const settlePlace = useMemo(() => (to) => { setPlace(to); setStory(null) }, [])
  // The school's model comes once; a failure may be tried again.
  const bring = useMemo(() => {
    let coming = null
    return () => (coming ??= bringNorth(stage.current).catch((e) => { coming = null; throw e }))
  }, [])
  const move = useMemo(() => (line) => {
    const { gl, world } = stage.current
    shine(world.sun, line === SCHOOL)
    gl.shadowMap.needsUpdate = true
    setNorth(line === SCHOOL)
  }, [])
  useEffect(() => { // a phone waits until the school is asked for
    if (open && place !== 'bank' && tier !== 'low') bring().catch((e) => console.warn(e))
  }, [open, place, tier, bring])
  const fade = useMemo(() => (then) => {
    veil.current.classList.add('on')
    setTimeout(() => { then(); requestAnimationFrame(() => requestAnimationFrame(() => veil.current?.classList.remove('on'))) }, 280)
  }, [])
  const cross = () => visit.current?.cross()
  const close = () => {
    visit.current?.closed(story)
    setStory(null)
  }
  const tell = (id) => {
    if (story === id) return close()
    setWalked(true)
    setStory(id)
    telling.current = id
    visit.current?.go(id)
    // one looks down the street until it has come, then stands before it
    if (!north && STOPS.find((stop) => stop.id === id).there) bring().then(() => telling.current === id && visit.current?.go(id, true), (e) => console.warn(e))
  }
  useEffect(() => {
    telling.current = story
    if (!story) return
    const key = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close() }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [story])
  return (
    <>
      <Canvas
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={tier === 'low' ? Math.min(window.devicePixelRatio, 1.15) : [1, 1.6]}
        camera={{ near: 0.3, far: 900 }}
        onCreated={({ gl }) => {
          if (tier === 'low') freeOnLeave(gl)
          gl.domElement.addEventListener('webglcontextlost', () => document.hidden || onError(new Error('the graphics card dropped the scene')))
        }}
      >
        <Visitor visit={visit} start={first} onPlace={settlePlace} onEnd={setEnd} onWalk={walk} onLine={move} fade={fade} />
        <World files={files} tier={tier} stage={stage} onStep={onStep} onReady={show} onError={onError} tags={tags} shown={open && place === 'street'} open={story} north={north} />
      </Canvas>
      <div className="veil" ref={veil} />
      {open && (
        <>
          {place === 'street' && rua.panels.map((p, i) => (
            <button key={p.id} type="button" className="tag" ref={(el) => { tags.current[i] = el }} style={{ visibility: 'hidden' }} aria-hidden={story === p.id} onClick={() => tell(p.id)}>
              <span>{p[lang].label}</span>
            </button>
          ))}
          {place === 'street' && !walked && <p className="hint">{words.hint}</p>}
          <nav className="views" data-place={place} aria-label={words.move}>
            {place === 'bank' && <button type="button" className="go" onClick={cross}>{words.cross}</button>}
            {place === 'street' && (
              <>
                <Arrow sign={-1} label={words.left} visit={visit} end={end === -1} />
                <div className="stories">
                  {rua.panels.map((p) => <button key={p.id} type="button" aria-pressed={story === p.id} onClick={() => tell(p.id)}>{p[lang].label}</button>)}
                </div>
                <Arrow sign={1} label={words.right} visit={visit} end={end === 1} />
              </>
            )}
          </nav>
          {place === 'street' && <button type="button" className="across" onClick={() => (north ? visit.current?.home() : cross())}>{north ? words.home : words.across}</button>}
          {story && <Panel story={rua.panels.find((p) => p.id === story)} sources={rua.sources} lang={lang} words={words} onClose={close} />}
          <Credits words={words} />
        </>
      )}
    </>
  )
}
