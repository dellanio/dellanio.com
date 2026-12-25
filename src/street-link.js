// The way between the office and the street. They are two pages, because each
// changes three.js to its own needs; see the design in docs/superpowers/specs.
const TIER = 'dellanio.tier'
const HOME = import.meta.env.BASE_URL

export function goToStreet(tier) {
  try {
    sessionStorage.setItem(TIER, tier)
  } catch {
    // storage blocked: the street decides by itself
  }
  const here = new URLSearchParams(location.search)
  here.set('mode', 'day') // the way back is to the office, also at night
  here.delete('focus')
  history.replaceState(null, '', `${location.pathname}?${here}`)
  // The version keeps an old copy of the page, asking for files that are gone, from being used.
  const version = document.querySelector('meta[name="street"]')?.content
  location.assign(`${HOME}rua.html${version ? `?v=${version}` : ''}`)
}

// The quality the office was running at, if the visitor comes from there.
export function officeTier() {
  try {
    return sessionStorage.getItem(TIER)
  } catch {
    return null
  }
}

export function goToOffice() {
  let from = ''
  try {
    from = new URL(document.referrer)
  } catch {
    // opened from its own address
  }
  if (history.length > 1 && from.origin === location.origin && [HOME, `${HOME}index.html`].includes(from.pathname)) history.back()
  else location.assign(`${HOME}?mode=day`)
}

// A phone can't hold two scenes: leaving gives back this one's graphics memory,
// and coming back builds it again.
export function freeOnLeave(gl) {
  addEventListener('pagehide', () => gl.forceContextLoss(), { once: true })
  addEventListener('pageshow', (e) => e.persisted && location.reload())
}
