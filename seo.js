// Search engines and AI agents don't run the 3D scene, so the build writes the
// site's text into the page itself: a semantic copy of every panel (in
// <main id="texto">), static subpages (/cv, /portfolio, /servicos, /contato)
// with matching .md mirrors, Person/WebSite structured data, robots.txt,
// sitemap.xml, 404.html and llms.txt. All content comes from content/site.json.
import { createServer } from 'vite'
import rua from './content/rua.json'
import { CITY, PHOTOS } from './src/street/credits.js'
import { WORDS } from './src/street/words.js'

const SECTIONS = ['curriculo', 'sobre', 'portfolio', 'templates', 'games', 'cardapio', 'tv', 'contato']

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

async function loadContent(plugins) {
  const server = await createServer({
    configFile: false,
    plugins,
    logLevel: 'silent',
    cacheDir: 'node_modules/.vite-seo',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
  try {
    return await server.ssrLoadModule('/src/content.js')
  } finally {
    await server.close()
  }
}

const absHref = (site, href) => (href.startsWith('http://') || href.startsWith('https://') ? href : `${site}${href.startsWith('/') ? '' : '/'}${href}`)

// A panel block is a paragraph (string) or a list of strings / { text, href }.
const item = (i) => (typeof i === 'string' ? esc(i) : `<a href="${esc(i.href)}">${esc(i.text)}</a>`)
function blockHtml(b, next) {
  if (b.button) return `<p><a href="${esc(b.button.href)}">${esc(b.button.text)}</a></p>`
  if (Array.isArray(b)) return `<ul>${b.map((i) => `<li>${item(i)}</li>`).join('')}</ul>`
  // a short line right before a list reads as that list's heading
  return Array.isArray(next) && b.length < 60 ? `<h3>${esc(b)}</h3>` : `<p>${esc(b)}</p>`
}

function blockMd(b, next, site) {
  if (b.button) return `[${b.button.text}](${absHref(site, b.button.href)})`
  if (Array.isArray(b)) {
    return b.map((x) => (typeof x === 'string' ? `- ${x}` : `- [${x.text}](${absHref(site, x.href)})`)).join('\n')
  }
  return Array.isArray(next) && b.length < 60 ? `### ${b}` : b
}

const sectionHtml = (id, section) =>
  `<section id="${id}"><h2>${esc(section.title)}</h2>${section.body.map((b, i) => blockHtml(b, section.body[i + 1])).join('')}</section>`

const sectionMd = (section, site) =>
  `## ${section.title}\n\n${section.body.map((b, i) => blockMd(b, section.body[i + 1], site)).join('\n\n')}`

// The street's four stories, where they come from, and who took the photographs
// it was modelled on. The office's page carries this too: the list of names,
// the same in both languages, stands only once.
function streetHtml(lang) {
  const w = WORDS[lang], link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`, pt = lang === 'pt'
  const from = Object.keys(rua.sources), [before, data, by, terms] = w.city
  const stories = rua.panels.map((p) => `<h3>${esc(p[lang].title)}</h3><p>${esc(p[lang].body)} [${p.sources.map((s) => from.indexOf(s) + 1).join(', ')}]</p>`)
  const sources = from.map((s, i) => `<br>[${i + 1}] ${pt ? link(rua.sources[s].href, rua.sources[s].pt) : esc(rua.sources[s].en)}`)
  return `<section id="rua${pt ? '' : '-en'}"><h2>${esc(rua.title[lang])}</h2>${stories.join('')}<p>${esc(w.sources)}${sources.join('')}</p><h3>${esc(w.credits)}</h3><p>${esc(w.photos)}</p>`
    + (pt ? `<ul>${PHOTOS.map((p) => `<li>${link(p.href, p.title)}, ${esc(p.author)}, ${link(p.terms, p.licence)}</li>`).join('')}</ul>` : '')
    + `<p>${esc(before)} ${pt ? link(CITY.data, data) : esc(data)} ${esc(by)} ${pt ? link(CITY.terms, terms) : esc(terms)}.</p></section>`
}

function mainHtml({ SITE_DATA, resolveSection }) {
  const S = SITE_DATA
  const pt = SECTIONS.filter((id) => id !== 'curriculo').map((id) => sectionHtml(id, resolveSection(id, 'pt', { allProjects: true })))
  const en = SECTIONS.filter((id) => id !== 'curriculo').map((id) => sectionHtml(`${id}-en`, resolveSection(id, 'en', { allProjects: true })))
  const intro = (p) => p.body.map((b, i) => blockHtml(b, p.body[i + 1])).join('')
  return `<main id="texto" class="text-view" aria-label="Versão completa em texto">
<div class="text-view-bar"><a class="text-view-back" href="#">← Voltar à cena 3D</a><nav class="text-view-nav" aria-label="Páginas"><a href="/cv">Currículo</a><a href="/portfolio">Portfólio</a><a href="/servicos">Serviços</a><a href="/contato">Contato</a><a href="/llms.txt">llms.txt</a></nav></div>
<article lang="pt-BR"><h1>${esc(S.person.name)}</h1><p>${esc(S.summary.pt)}</p>${intro(resolveSection('curriculo', 'pt'))}${pt.join('')}${streetHtml('pt')}</article>
<article lang="en"><h2>${esc(S.person.name)} (English)</h2><p>${esc(S.summary.en)}</p>${intro(resolveSection('curriculo', 'en'))}${en.join('')}${streetHtml('en')}</article>
</main>`
}

function pageMarkdown(page, { SITE_DATA, resolveSection }) {
  const site = SITE_DATA.site
  const ptBlocks = page.ptSections.map((id) => sectionMd(resolveSection(id, 'pt', { allProjects: true }), site)).join('\n\n')
  const enBlocks = page.enSections.map((id) => sectionMd(resolveSection(id, 'en', { allProjects: true }), site)).join('\n\n')
  return `# ${page.heading}

> ${SITE_DATA.summary.pt}

Fonte canônica: ${site}/${page.slug} · Cena 3D: ${site}/?mode=${page.mode}&focus=${page.focus}

${ptBlocks}

## English

> ${SITE_DATA.summary.en}

${enBlocks}
`
}

function pageHtml(page, { SITE_DATA, resolveSection }) {
  const site = SITE_DATA.site
  const ptBlocks = page.ptSections.map((id) => sectionHtml(id, resolveSection(id, 'pt', { allProjects: true }))).join('')
  const enBlocks = page.enSections.map((id) => sectionHtml(`${id}-en`, resolveSection(id, 'en', { allProjects: true }))).join('')
  const navLinks = SITE_DATA.pages
    .map((p) => (p.slug === page.slug ? `<strong>${esc(p.label)}</strong>` : `<a href="/${p.slug}">${esc(p.label)}</a>`))
    .join(' · ')
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(page.title)}</title>
    <meta name="description" content="${esc(page.note)}" />
    <link rel="canonical" href="${site}/${page.slug}" />
    <link rel="alternate" type="text/markdown" href="/${esc(page.slug)}.md" />
    <link rel="describedby" href="/llms.txt" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <style>
      body{margin:0;background:#0d0a08;color:#f6efe4;font-family:'Space Grotesk','Segoe UI',system-ui,sans-serif;line-height:1.65;padding:28px 20px 64px}
      header,main,footer{max-width:760px;margin:0 auto}
      header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding-bottom:16px;margin-bottom:24px;border-bottom:1px solid rgba(255,255,255,.14)}
      nav{display:flex;flex-wrap:wrap;gap:10px;font-size:14px;align-items:center}
      .btn{display:inline-flex;align-items:center;padding:8px 16px;border-radius:999px;background:rgba(37,99,235,.22);border:1px solid rgba(56,189,248,.45);color:#f6efe4;font-weight:600;text-decoration:none}
      a{color:#7dd3fc;text-decoration:none;border-bottom:1px solid rgba(56,189,248,.4)}
      a.btn{border-bottom:1px solid rgba(56,189,248,.45)}
      a:hover{color:#fff}
      h1{margin:0 0 12px;font-size:30px;line-height:1.2}
      h2{margin:28px 0 10px;font-size:21px;color:#38bdf8}
      h3{margin:18px 0 8px;font-size:17px}
      ul{padding-left:20px}
      li{margin-bottom:6px}
      footer{margin-top:40px;padding-top:16px;border-top:1px solid rgba(255,255,255,.12);font-size:13px;color:rgba(246,239,228,.7)}
    </style>
  </head>
  <body>
    <header>
      <a class="btn" href="/?mode=${esc(page.mode)}&amp;focus=${esc(page.focus)}">Abrir na cena 3D</a>
      <nav aria-label="Navegação">${navLinks} · <a href="/">Início</a> · <a href="/${esc(page.slug)}.md">Markdown</a> · <a href="/llms.txt">llms.txt</a></nav>
    </header>
    <main>
      <article lang="pt-BR">
        <h1>${esc(page.heading)}</h1>
        <p>${esc(SITE_DATA.summary.pt)}</p>
        ${ptBlocks}
      </article>
      <article lang="en">
        <h2>English</h2>
        <p>${esc(SITE_DATA.summary.en)}</p>
        ${enBlocks}
      </article>
    </main>
    <footer>
      Versão em texto puro: <a href="/${esc(page.slug)}.md">/${esc(page.slug)}.md</a> · Índice para agentes: <a href="/llms.txt">/llms.txt</a>
    </footer>
  </body>
</html>
`
}

function jsonLd({ SITE_DATA, CONTENT, LINKS, PROJECTS }) {
  const SITE = SITE_DATA.site
  const P = SITE_DATA.person
  const L = LINKS.pt
  const person = {
    '@type': 'Person',
    '@id': `${SITE}/#person`,
    name: P.name,
    url: `${SITE}/`,
    image: `${SITE}/og-image.jpg`,
    jobTitle: P.jobTitle,
    description: CONTENT.pt.curriculo.body[1],
    address: {
      '@type': 'PostalAddress',
      addressLocality: P.address.locality,
      addressRegion: P.address.region,
      addressCountry: P.address.country,
    },
    knowsLanguage: P.knowsLanguage,
    knowsAbout: P.knowsAbout,
    sameAs: [L.linkedin.href, L.github.href, L.medium.href],
    seeks: { '@type': 'Demand', description: P.seeks },
  }
  const works = PROJECTS.map((p) => ({
    '@type': 'CreativeWork',
    name: p.name,
    url: p.href,
    description: p.desc.pt,
    author: { '@id': person['@id'] },
  }))
  return {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: P.name, inLanguage: ['pt-BR', 'en'], publisher: { '@id': person['@id'] } },
      { '@type': 'ProfilePage', '@id': `${SITE}/#page`, url: `${SITE}/`, isPartOf: { '@id': `${SITE}/#website` }, mainEntity: { '@id': person['@id'] }, inLanguage: 'pt-BR', hasPart: works },
    ],
  }
}

// llms.txt (spec v2.1): short index with <= 4k tokens (~16 KB); details live behind .md links.
function llmsTxt({ SITE_DATA, LINKS }, { includeFull = false } = {}) {
  const S = SITE_DATA
  const SITE = S.site
  const L = LINKS.pt
  const pages = S.pages.map((p) => `- [${p.label}](/${p.slug}.md): ${p.note}`)
  if (includeFull) pages.push(`- [Conteúdo completo concatenado](/llms-full.txt): versão integral das páginas acima em um único arquivo.`)
  const pageLines = pages.join('\n')
  const enLines = [
    `- [Résumé & About](/cv.md): Career summary, technical skills in software engineering and applied AI, plus latest Medium articles.`,
    `- [Portfolio](/portfolio.md): Pinned open-source projects, live platforms, templates and games showcase.`,
    `- [Services](/servicos.md): Engineering leadership, architecture, generative AI and tech lead mentoring.`,
    `- [Contact](/contato.md): Direct channels (LinkedIn, WhatsApp, GitHub, Medium) and [English 3D view](/?lang=en).`,
  ].join('\n')
  const externalLines = [
    `- [${L.linkedin.text}](${L.linkedin.href}): Perfil profissional e histórico completo.`,
    `- [${L.github.text}](${L.github.href}): Repositórios open source e projetos fixados.`,
    `- [${L.medium.text}](${L.medium.href}): Artigos sobre engenharia de software e IA.`,
    `- [Portfólio](${S.externalSites.portfolio}): Vitrine dedicada dos projetos em produção.`,
    `- [Ver templates](${S.externalSites.templates}): Modelos prontos de sites e softwares.`,
    `- [Games](${S.externalSites.games}): Jogos criados e publicados.`,
    `- [${L.whatsapp.text}](${L.whatsapp.href}): Contato direto por mensagem.`,
  ].join('\n')

  const out = `# ${S.person.name}

> ${S.summary.pt}

Base URL: ${SITE}/

${S.siteNote.pt}

## Páginas em Markdown

${pageLines}

## English

> ${S.summary.en}

${enLines}

## Recursos externos

${externalLines}
`
  if (Buffer.byteLength(out, 'utf8') > 16000) {
    throw new Error(`llms.txt exceeded 16000 bytes (${Buffer.byteLength(out, 'utf8')})`)
  }
  return out
}

function llmsFullTxt({ SITE_DATA }, pageMarkdowns) {
  const S = SITE_DATA
  return `# ${S.person.name} — Conteúdo Completo

> ${S.summary.pt}

Base URL: ${S.site}/

${pageMarkdowns.join('\n\n---\n\n')}
`
}

function notFoundHtml(SITE_DATA) {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>404 — Página não encontrada · ${esc(SITE_DATA.person.name)}</title>
    <meta name="robots" content="noindex" />
    <style>
      body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#0d0a08;color:#f6efe4;font-family:'Space Grotesk','Segoe UI',system-ui,sans-serif;line-height:1.6}
      main{max-width:560px;padding:32px;border:1px solid rgba(255,255,255,.14);border-radius:18px;background:rgba(24,18,14,.72)}
      .kicker{margin:0 0 8px;font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#38bdf8}
      h1{margin:0 0 12px;font-size:28px;line-height:1.2}
      p{margin:0 0 18px;color:rgba(246,239,228,.86)}
      ul{margin:0;padding-left:18px;display:grid;gap:8px}
      a{color:#7dd3fc;text-decoration:none;border-bottom:1px solid rgba(56,189,248,.4)}
      a:hover{color:#fff;border-color:#38bdf8}
    </style>
  </head>
  <body>
    <main>
      <p class="kicker">Erro 404</p>
      <h1>404 — Página não encontrada</h1>
      <p>O endereço acessado não existe em dellanio.com.</p>
      <ul>
        <li><a href="/">Cena 3D (Início)</a></li>
        <li><a href="/#texto">Versão completa em texto</a></li>
        <li><a href="/cv">Currículo</a> · <a href="/portfolio">Portfólio</a> · <a href="/servicos">Serviços</a> · <a href="/contato">Contato</a></li>
        <li><a href="/llms.txt">Índice para agentes (/llms.txt)</a></li>
      </ul>
    </main>
  </body>
</html>
`
}

export function seo(contentPlugins) {
  let content
  const get = async () => (content ??= await loadContent(contentPlugins))
  return {
    name: 'seo',
    async transformIndexHtml(html, { path }) {
      if (path !== '/index.html') return // the street is a scene on its own: the text stays in one place
      const c = await get()
      return html
        .replace('</head>', `<script type="application/ld+json">${JSON.stringify(jsonLd(c)).replace(/</g, '\\u003c')}</script>\n  </head>`)
        .replace('<div id="root"></div>', `<div id="root"></div>\n    ${mainHtml(c)}`)
    },
    async generateBundle() {
      const c = await get()
      const SITE = c.SITE_DATA.site
      const today = new Date().toISOString().slice(0, 10)
      this.emitFile({ type: 'asset', fileName: '404.html', source: notFoundHtml(c.SITE_DATA) })
      const pageMarkdowns = []
      for (const page of c.SITE_DATA.pages) {
        const md = pageMarkdown(page, c)
        pageMarkdowns.push(md)
        this.emitFile({ type: 'asset', fileName: `${page.slug}.md`, source: md })
        this.emitFile({ type: 'asset', fileName: `${page.slug}.html`, source: pageHtml(page, c) })
      }
      const fullTxt = llmsFullTxt(c, pageMarkdowns)
      const includeFull = Buffer.byteLength(fullTxt, 'utf8') <= 5 * 1024 * 1024
      if (includeFull) this.emitFile({ type: 'asset', fileName: 'llms-full.txt', source: fullTxt })
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: llmsTxt(c, { includeFull }) })
      this.emitFile({
        type: 'asset',
        fileName: '.well-known/security.txt',
        source: [
          `Contact: mailto:${c.SITE_DATA.person.email}`,
          `Contact: ${c.LINKS.pt.linkedin.href}`,
          'Expires: 2027-12-31T23:59:59.000Z',
          'Preferred-Languages: pt, en',
          `Canonical: ${SITE}/.well-known/security.txt`,
          '',
        ].join('\n'),
      })
      const subpageUrls = c.SITE_DATA.pages
        .map(
          (p) => `  <url>
    <loc>${SITE}/${p.slug}</loc>
    <lastmod>${today}</lastmod>
  </url>`,
        )
        .join('\n')
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${SITE}/</loc>
    <lastmod>${today}</lastmod>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="${SITE}/"/>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}/?lang=en"/>
  </url>
${subpageUrls}
</urlset>
`,
      })
    },
  }
}
