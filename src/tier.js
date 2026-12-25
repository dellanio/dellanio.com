// Phones, touch-first devices and low core counts start in low quality,
// graphics built into the processor in medium (fewer pixels, rebuilt over time).
// ?quality=low|medium|high forces a tier (handy for testing).
const TIERS = ['low', 'medium', 'high']
export function initialTier() {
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
