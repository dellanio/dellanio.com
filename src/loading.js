import { getLang } from './i18n'

const overlay = document.getElementById('arrival')
const root = document.getElementById('root')
const en = getLang() === 'en'

if (overlay) {
  root.inert = true
  if (en) overlay.querySelector('a').textContent = 'Text mode'
}

export function loadingStage(stage) {
  if (!overlay?.isConnected) return
  const labels = {
    day: en ? 'Loading the office…' : 'Carregando o escritório…',
    night: en ? 'Loading the bar…' : 'Carregando o boteco…',
    lighting: en ? 'Preparing the lighting…' : 'Preparando a iluminação…',
  }
  overlay.querySelector('[role=status]').textContent = labels[stage]
}

export function revealScene() {
  if (!overlay?.isConnected || overlay.classList.contains('departing')) return
  root.inert = false
  overlay.inert = true
  overlay.classList.add('departing')
  // Also clean up if transitions are disabled or the text view took over.
  window.setTimeout(() => overlay.remove(), 400)
}
