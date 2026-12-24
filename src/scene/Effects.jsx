import { compileRoom } from './compileRoom'
import { loadingStage, revealScene } from '../loading'
import React, { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { timeState } from './state'
import { OfficeRenderer } from './render/OfficeRenderer'
import { warmPasses } from './render/pipeline'
import { loadIrradiance } from './render/irradiance'
import { roomAt } from './render/rooms'

// Compile after Morph has hidden inactive objects. Rendering a material before
// linking completes forces a synchronous GPU wait. Never reparent meshes or
// reveal merged originals.
function useScenePrograms(tier) {
  const [ready, setReady] = useState(false)
  const phase = useRef('initial')
  useFrame(state => {
    if (phase.current === 'initial') {
      phase.current = 'compiling'
      loadingStage('lighting')
      loadIrradiance(roomAt(timeState.t)).then(() => Promise.all([compileRoom(state), warmPasses(state.gl, tier)])).catch(error => console.warn('Scene precompile failed', error)).finally(() => setReady(true))
    } else if (ready && phase.current === 'compiling') {
      // Priority 2 runs after the renderer (1). Wait one paint before fading.
      phase.current = 'shown'
      requestAnimationFrame(revealScene)
    }
  }, 2)
  return ready
}

export function Effects({ tier }) {
  return useScenePrograms(tier) ? <OfficeRenderer tier={tier} /> : null
}
