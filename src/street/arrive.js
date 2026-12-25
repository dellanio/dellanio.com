// The street's first program: small, without three.js. It puts the dawn on the
// screen, brings the files behind it and then calls the scene.
import '../loading.css'
import './street.css'
import './dawn/dawn.css'
import rowUrl from './dawn/row.json?url'
import image from './dawn/row.webp?url'
import { getLang } from '../i18n'
import { initialTier } from '../tier'
import { goToOffice, officeTier } from '../street-link'
import { createDawn } from './dawn/dawn'
import { fetchAll } from './files'
import { houseFiles, streetFiles } from './list'
import { WORDS } from './words'

const FILES = 0.78 // share of the wait that is the files; the rest is getting the scene ready
const PATIENCE = 6000 // ms until the way back is offered

const params = new URLSearchParams(location.search)
const words = WORDS[getLang()]
const $ = (id) => document.getElementById(id)
const back = $('back'), trouble = $('trouble')

document.title = words.title
back.textContent = `← ${words.back}`
$('trouble-back').textContent = words.back
$('trouble-text').textContent = words.text
$('again').textContent = words.again
for (const a of [back, $('trouble-back')]) a.addEventListener('click', (e) => { e.preventDefault(); goToOffice() })
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open], .panel')) goToOffice() })

function explain(message, retry = true) {
  $('trouble-why').textContent = message
  $('again').hidden = !retry
  $('trouble-text').hidden = retry
  back.hidden = trouble.contains($('trouble-back'))
  trouble.hidden = false
}

function draws3d() {
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}

// The drawing comes first and alone. Without it, the plain wait does.
async function drawing() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  try {
    const picture = new Image()
    picture.src = image
    const [row] = await Promise.all([fetch(rowUrl).then((r) => r.json()), picture.decode()])
    return row
  } catch {
    return null
  }
}

async function arrive() {
  if (!draws3d()) return explain(words.unable, false)
  const tier = params.has('quality') ? initialTier() : officeTier() ?? initialTier()
  const row = await drawing()
  const dawn = createDawn($('cover'), { row, image, label: row ? words.dawning : words.loading, reduced: !row })
  const patience = setTimeout(() => { back.hidden = false }, PATIENCE)
  const fail = (e) => {
    console.error(e)
    clearTimeout(patience)
    dawn.hold()
    explain(navigator.onLine ? words.failed : `${words.failed} ${words.offline}`)
  }
  const came = new Set()
  let bytes = 0, steps = 0
  const tell = () => dawn.progress(FILES * bytes + (1 - FILES) * steps)
  try {
    const [files, { mount }] = await Promise.all([
      fetchAll(streetFiles(tier === 'low'), {
        onBytes: (share) => { bytes = share; tell() },
        onFile: (name) => {
          came.add(name)
          const house = name.match(/^casa\d+/)?.[0]
          if (house && houseFiles(house).every((n) => came.has(n))) dawn.arrived(house)
        },
      }),
      import('./main.jsx'),
    ])
    mount($('root'), {
      files, tier, lang: getLang(), words, start: params.get('vista'),
      onStep: (share) => { steps = share; tell() },
      onReady: async () => {
        await dawn.finish()
        clearTimeout(patience)
        back.hidden = false
      },
      onError: fail,
    })
  } catch (e) {
    fail(e)
  }
}
arrive()
