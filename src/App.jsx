import React, { useCallback, useEffect, useRef, useState } from 'react'
import { SRGBColorSpace, PCFSoftShadowMap } from 'three'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { prepareRoom } from './scene/objects'
import { loadingStage, revealScene } from './loading'
import { Experience } from './scene/Experience'
import { warmPasses } from './scene/render/pipeline'
import { timeState, autoMode } from './scene/state'
import { CAMERAS } from './scene/layout'
import { Hud } from './Hud'
import { PoolGame } from './game/PoolGame'
import { ArcadeMenu } from './ArcadeMenu'
import { setPlaying as setPoolPlaying } from './game/store'
import { startBotecoRadio, leaveBotecoRadio } from './radio'

// Phones, touch-first devices and low core counts start in low quality,
// graphics built into the processor in medium (fewer pixels, rebuilt over time).
// ?quality=low|medium|high forces a tier (handy for testing).
const TIERS = ['low', 'medium', 'high']
function initialTier() {
  const forced = new URLSearchParams(location.search).get('quality')
  if (forced) return TIERS.includes(forced) ? forced : 'high'
  const coarse = matchMedia('(pointer: coarse)').matches
  if (coarse || innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4) return 'low'
  return integratedGraphics() ? 'medium' : 'high'
}

function integratedGraphics() {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' })
  if (!gl) return true
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  if (/NVIDIA|GeForce|RTX|GTX|Quadro|Radeon (RX|Pro)|Arc\b.*[AB]\d{3}|Apple M\d+ (Pro|Max|Ultra)/i.test(name)) return false
  return /Intel|Radeon|AMD|Apple|Adreno|Mali|SwiftShader|llvmpipe|Microsoft Basic/i.test(name)
}

function initialMode() {
  const forced = new URLSearchParams(location.search).get('mode')
  return forced === 'day' || forced === 'night' ? forced : autoMode()
}

export default function App() {
  const [mode, setMode] = useState(() => {
    const m = initialMode()
    loadingStage(m)
    prepareRoom(m)
    timeState.t = timeState.target = m === 'night' ? 1 : 0
    return m
  })

  // Debug: ?t=0.6 freezes the day→night transition at that point.
  const frozenT = useState(() => {
    const t = parseFloat(new URLSearchParams(location.search).get('t'))
    return Number.isFinite(t) ? t : null
  })[0]
  // A mode forced in the URL counts as the visitor's choice: no auto switching.
  const [manual, setManual] = useState(() => new URLSearchParams(location.search).has('mode'))
  const [selected, setSelected] = useState(() => new URLSearchParams(location.search).get('focus'))
  const [tier, setTier] = useState(initialTier)
  const low = tier === 'low'
  const [scale, setScale] = useState(1)
  // The day/night switch itself dips the frame rate for a moment; that must not
  // be read as a slow device (dropping quality rebuilds the effects and
  // recompiles shaders, which would make the hitch far worse). Neither is a
  // background tab, throttled by the browser. A quality forced in the URL is
  // never changed.
  const switchedAt = useRef(0)
  const building = useRef(false)
  const onDecline = useCallback(() => {
    if (new URLSearchParams(location.search).has('quality') || document.hidden) return
    if (timeState.t !== timeState.target || performance.now() - switchedAt.current < 4000) return
    if (building.current) return // the other room, in the background
    if (tier === 'high') setTier('medium')
    else if (!low) setTier('low')
    else setScale((s) => Math.max(0.7, Math.round(s * 10 - 1) / 10))
  }, [low, tier])

  const firstMode = useRef(true)
  useEffect(() => {
    switchedAt.current = performance.now()
    if (!firstMode.current) prepareRoom(mode)
    timeState.target = mode === 'night' ? 1 : 0
    if (frozenT !== null) timeState.t = timeState.target = frozenT
    if (!firstMode.current) setSelected(null)
    firstMode.current = false
  }, [mode])

  // The boteco has its radio on; the office is quiet.
  useEffect(() => {
    if (mode === 'night') startBotecoRadio()
    else leaveBotecoRadio()
  }, [mode])

  // At 18h the office turns into the boteco on its own, unless the visitor chose a side.
  useEffect(() => {
    if (manual) return
    const id = setInterval(() => setMode(autoMode()), 30_000)
    return () => clearInterval(id)
  }, [manual])

  const [textMode, setTextMode] = useState(() => location.hash === '#texto')
  useEffect(() => {
    const syncHash = () => setTextMode(location.hash === '#texto')
    addEventListener('hashchange', syncHash)
    return () => removeEventListener('hashchange', syncHash)
  }, [])
  useEffect(() => {
    document.body.classList.toggle('text-mode', textMode)
  }, [textMode])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (location.hash === '#texto') {
        history.replaceState(null, '', location.pathname + location.search)
        setTextMode(false)
      }
      setSelected(null)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  // Clicking the pool table flies the camera over it, then the playable table
  // fades in on top (the "focus" effect) after the camera has arrived.
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (selected !== 'sinuca') return setPlaying(false)
    const id = setTimeout(() => setPlaying(true), 750)
    return () => clearTimeout(id)
  }, [selected])
  useEffect(() => setPoolPlaying(playing), [playing])
  const exitGame = useCallback(() => setSelected(null), [])

  // The arcade works the same way: the camera faces its screen, then the game
  // menu opens over the scene.
  const [arcade, setArcade] = useState(false)
  // A direct arcade link pauses the canvas before its first frame.
  useEffect(() => {
    if (arcade) revealScene()
  }, [arcade])
  useEffect(() => {
    if (selected !== 'fliperama') return setArcade(false)
    const id = setTimeout(() => setArcade(true), 750)
    return () => clearTimeout(id)
  }, [selected])

  const [preparing, setPreparing] = useState(false)
  const prepareSwitch = useCallback(() => {
    if (preparing || navigator.connection?.saveData) return
    prepareRoom(mode === 'day' ? 'night' : 'day')
    setPreparing(true)
  }, [mode, preparing])

  // Builds the other room once the visitor has left this one alone for a
  // moment, so that the switch finds it ready. Phones wait for the intent.
  useEffect(() => {
    if (low || preparing || selected || textMode) return
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('bake')) return // its lamps would light this room
    let id
    const wait = () => {
      clearTimeout(id)
      id = setTimeout(() => (document.getElementById('arrival') || document.hidden ? wait() : prepareSwitch()), 2500)
    }
    wait()
    const events = ['pointermove', 'pointerdown', 'wheel', 'keydown']
    for (const e of events) addEventListener(e, wait, { passive: true })
    return () => {
      clearTimeout(id)
      for (const e of events) removeEventListener(e, wait)
    }
  }, [low, preparing, selected, textMode, prepareSwitch])

  // True while the switch waits for the room it goes to.
  const [waiting, setWaiting] = useState(false)
  useEffect(() => {
    const other = mode === 'day' ? 'night' : 'day'
    const id = setInterval(() => {
      building.current = preparing && !(timeState.ready.day && timeState.ready.night)
      setWaiting(timeState.ready[other] && !timeState.ready[mode])
      if (timeState.ready.day && timeState.ready.night) clearInterval(id)
    }, 200)
    return () => clearInterval(id)
  }, [mode, preparing])

  const toggle = useCallback(() => {
    setManual(true)
    setMode((m) => (m === 'day' ? 'night' : 'day'))
  }, [])

  return (
    <>
      <Canvas
        // Tone mapping is applied once, by the last pass (scene/render/passes.js).
        gl={{ antialias: false, outputColorSpace: SRGBColorSpace, powerPreference: 'high-performance' }}
        shadows={{ type: PCFSoftShadowMap }}
        // the arcade menu or text mode covers the scene: stop drawing so CPU/GPU rest
        frameloop={arcade || textMode ? 'never' : 'always'}
        dpr={low ? Math.min(window.devicePixelRatio, 1.15) * scale : [1, 1.6]}
        camera={{ fov: CAMERAS[mode].fov, position: CAMERAS[mode].pos, near: 0.2, far: 60 }}
        onCreated={({ gl }) => {
          gl.debug.checkShaderErrors = import.meta.env.DEV // reading the logs stalls the first frame of each material
          warmPasses(gl, tier)
        }}
        onPointerMissed={() => setSelected(null)}
      >
        {/* drop to low quality if the frame rate keeps sagging */}
        <PerformanceMonitor onDecline={onDecline} bounds={() => [57, 80]} />
        <Experience selected={selected} onSelect={setSelected} low={low} tier={tier} mode={mode} preparing={preparing} />
      </Canvas>
      {playing ? (
        <PoolGame onExit={exitGame} />
      ) : arcade ? (
        <ArcadeMenu onExit={exitGame} />
      ) : (
        <Hud mode={mode} waiting={waiting} selected={selected} onSelect={setSelected} onToggle={toggle} onPrepareSwitch={prepareSwitch} />
      )}
    </>
  )
}
