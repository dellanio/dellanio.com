import React, { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, N8AO, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { timeState, lerp } from './state'

// Ambient occlusion grounds the objects; bloom only picks up emissive values
// above 1 (lamps, fridge, fluorescent tube), so it mostly shows at night.
// Low quality drops AO and MSAA, the two most expensive passes.
export function Effects({ low }) {
  // The composer watches CSS size. DPR changes alone leave the HDR buffers
  // at their previous resolution unless we explicitly resync them.
  const composer = useRef()
  const dpr = useThree((s) => s.viewport.dpr)
  useEffect(() => { composer.current?.setSize() }, [dpr])
  const bloom = useRef()
  const vignette = useRef()
  useFrame(() => {
    const t = timeState.t
    // by day only a whisper (disabled in low quality to avoid mobile bloom artifacts)
    if (bloom.current) bloom.current.intensity = lerp(low ? 0 : 0.15, low ? 0.29 : 0.43, t)
    if (vignette.current) vignette.current.darkness = lerp(0.36, 0.58, t)
  })
  const tail = [
    <Bloom key="bloom" ref={bloom} mipmapBlur levels={low ? 4 : 6} radius={0.58} luminanceThreshold={1.12} luminanceSmoothing={0.28} intensity={0.15} />,
    <ToneMapping key="tone" mode={ToneMappingMode.ACES_FILMIC} />,
    <Vignette key="vignette" ref={vignette} offset={0.25} darkness={0.45} />,
  ]
  // Separate trees: EffectComposer doesn't handle children toggling in place.
  return low ? (
    <EffectComposer ref={composer} key="low" multisampling={0} enableNormalPass={false}>
      {tail}
    </EffectComposer>
  ) : (
    <EffectComposer ref={composer} key="high" multisampling={2} enableNormalPass={false}>
      <N8AO aoRadius={0.42} distanceFalloff={0.65} intensity={2.4} halfRes quality="low" />
      {tail}
    </EffectComposer>
  )
}
