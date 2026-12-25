import MEDIUM_POSTS from 'virtual:medium-posts'
import siteData from '../content/site.json'

// Camera framing for each hotspot. pos = camera position, target = point looked at.
export const VIEWS = {
  curriculo: { pos: [1.0, 1.55, 4.65], target: [0.03, 1.15, 2.72] },
  portfolio: { pos: [2.1, 2.1, -2.3], target: [4.93, 2.1, -2.34] },
  sobre: { pos: [2.2, 2.25, 0.1], target: [4.85, 2.1, -0.1] },
  contato: { pos: [2.85, 1.55, 0.95], target: [4.62, 0.98, 0.1] }, // the tablet on the sideboard
  games: { pos: [3.38, 1.28, -0.12], target: [4.6, 0.86, -0.5] }, // close on the two controllers in their dock
  templates: { pos: [-0.8, 1.58, -1.85], target: [-0.215, 1.48, -4.45], minViewHeight: 1.98 }, // include the frame and shelf, clear of the shutter
  aurora: { pos: [0.75, 1.75, -2.75], target: [1.55, 1.68, -4.5] }, // up to the window, past the left of the monitor, on the way out to the street
  sinuca: { pos: [-2.25, 2.2, 0], target: [0, 0.8, 0] }, // from the side, under the lamp, the table runs across the screen
  cardapio: { pos: [1.9, 2.15, -1.3], target: [4.93, 2.1, -1.39] },
  tv: { pos: [-0.25, 2.62, -0.4], target: [1.1, 2.45, -1.7] },
  fliperama: { pos: [1.7, 1.38, -2.85], target: [1.7, 1.2, -4.05] }, // square on to the arcade screen
  mesa: { pos: [0.8, 2.0, -0.9], target: [-1.3, 0.7, -3.0] },
}

export const SITE_DATA = siteData
export const LINKS = { pt: siteData.links, en: siteData.links }
export const PROJECTS = siteData.projects

// Language label shown on a project card ("AI" is a platform, not a language).
export const projectLang = (p, lang) => (p.lang === 'AI' ? (lang === 'en' ? 'AI platform' : 'Plataforma IA') : p.lang)

// "set. 2026" / "Sep 2026" from "2026-09-14".
const monthYear = (iso, lang) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString(lang === 'en' ? 'en-US' : 'pt-BR', { month: 'short', year: 'numeric' }).replace(' de ', ' ')

const projectList = (lang, limit) => {
  const items = limit ? PROJECTS.slice(0, limit) : PROJECTS
  return items.map((p) => ({ text: `${p.name} (${projectLang(p, lang)}) — ${p.desc[lang]}`, href: p.href }))
}

const mediumList = (lang) =>
  MEDIUM_POSTS.map((p) => ({ text: `${p.title.replace(/\s+/g, ' ').trim()} · ${monthYear(p.date, lang)}`, href: p.href }))

function resolveBlock(block, lang, { allProjects = false } = {}) {
  if (typeof block === 'string' || Array.isArray(block)) return block
  if (block.button) return { button: { text: block.button.text, href: siteData.externalSites[block.button.site] } }
  if (block.ref === 'projects') return projectList(lang, allProjects ? undefined : block.limit)
  if (block.ref === 'medium') return mediumList(lang)
  if (block.ref === 'links') return block.keys.map((k) => siteData.links[k])
  if (block.list) return block.list.map((entry) => (entry.link ? siteData.links[entry.link] : entry))
  return block
}

export function resolveSection(id, lang, opts) {
  const raw = siteData.sections[lang][id]
  return {
    kicker: raw.kicker,
    title: raw.title,
    intro: raw.intro, // 3D panel only: the text pages open with the site summary
    body: raw.body.map((block) => resolveBlock(block, lang, opts)),
  }
}

const buildLangContent = (lang) =>
  Object.fromEntries(Object.keys(siteData.sections[lang]).map((id) => [id, resolveSection(id, lang)]))

export const CONTENT = {
  pt: buildLangContent('pt'),
  en: buildLangContent('en'),
}

export const NAV = siteData.nav
export const HOTSPOT_LABELS = siteData.hotspotLabels
export const UI = siteData.ui
