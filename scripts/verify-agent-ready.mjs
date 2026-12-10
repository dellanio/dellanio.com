// Smoke test for agent-ready HTTP endpoints, headers, parity and relative links.
// Usage: node scripts/verify-agent-ready.mjs [baseUrl]
const base = (process.argv[2] || 'https://dellanio.com').replace(/\/+$/, '')

let failures = 0
function check(ok, label, detail = '') {
  const tag = ok ? 'PASS' : 'FAIL'
  console.log(`[${tag}] ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures++
}

async function req(path, opts = {}) {
  const res = await fetch(`${base}${path}`, { redirect: 'follow', ...opts })
  const text = await res.text()
  return { status: res.status, ct: res.headers.get('content-type') || '', link: res.headers.get('link') || '', text }
}

// T1: honest 404s
{
  const r1 = await req('/nao-existe-xyz123')
  check(r1.status === 404 && r1.ct.includes('text/html'), 'T1 unknown route', `${r1.status} ${r1.ct}`)
  const r2 = await req('/pagina.md')
  check(r2.status === 404 && r2.ct.includes('text/plain'), 'T1 missing .md', `${r2.status} ${r2.ct}`)
  const r3 = await req('/.well-known/nao-existe.txt')
  check(r3.status === 404 && r3.ct.includes('text/plain'), 'T1 missing .well-known/*', `${r3.status} ${r3.ct}`)
}

// T2: semantic HTML on /
const home = await req('/')
{
  const h1Count = (home.text.match(/<h1\b/g) || []).length
  const bytes = Buffer.byteLength(home.text, 'utf8')
  check(home.status === 200 && h1Count === 1, 'T2 single <h1> on /', `h1=${h1Count}`)
  check(bytes >= 19343, 'T2 / size >= 19343 bytes', `${bytes} bytes`)
  check(home.text.includes('id="texto"') && home.text.includes('href="#texto"'), 'T2 #texto view & link present')
}

// T3: .md mirrors
for (const slug of ['cv', 'portfolio', 'servicos', 'contato']) {
  const r = await req(`/${slug}.md`)
  check(r.status === 200 && r.ct.includes('text/markdown'), `T3 /${slug}.md`, `${r.status} ${r.ct}`)
}

// T4: discovery in <head> and Link header
{
  const cv = await req('/cv')
  const hasHtmlLink = cv.text.includes('type="text/markdown"') && cv.text.includes('rel="describedby"')
  const hasHttpLink = cv.link.includes('rel="alternate"') && cv.link.includes('type="text/markdown"')
  check(cv.status === 200 && hasHtmlLink, 'T4 <link> discovery on /cv', `html=${hasHtmlLink}`)
  check(hasHttpLink, 'T4 HTTP Link header on /cv', cv.link || '(missing)')
}

// T5: llms.txt v2.1 index + relative links resolve 200
{
  const llms = await req('/llms.txt')
  const lines = llms.text.split(/\r?\n/)
  const bytes = Buffer.byteLength(llms.text, 'utf8')
  const validHead = lines[0]?.startsWith('# ') && lines[2]?.startsWith('> ') && lines[4]?.startsWith('Base URL: ')
  check(llms.status === 200 && validHead && bytes <= 16000, 'T5 /llms.txt format & size', `${bytes} bytes`)

  const relLinks = [...new Set([...llms.text.matchAll(/\]\((\/[^)\s]+)\)/g)].map((m) => m[1]))]
  for (const rel of relLinks) {
    const r = await req(rel)
    check(r.status === 200, `T5 relative link ${rel}`, `${r.status}`)
  }
}

// T6: llms-full.txt
{
  const full = await req('/llms-full.txt')
  const bytes = Buffer.byteLength(full.text, 'utf8')
  check(full.status === 200 && bytes > 0 && bytes <= 5 * 1024 * 1024, 'T6 /llms-full.txt', `${full.status} ${bytes} bytes`)
}

// T7: security.txt, JSON-LD, sitemap.xml, robots.txt
{
  const sec = await req('/.well-known/security.txt')
  check(sec.status === 200 && sec.ct.includes('text/plain') && sec.text.includes('Contact:'), 'T7 /.well-known/security.txt', `${sec.status} ${sec.ct}`)
  const ldCount = (home.text.match(/application\/ld\+json/g) || []).length
  check(ldCount >= 1, 'T7 JSON-LD on /', `count=${ldCount}`)
  const sm = await req('/sitemap.xml')
  const hasAll = ['/', '/cv', '/portfolio', '/servicos', '/contato'].every((p) => sm.text.includes(`${base}${p}</loc>`))
  check(sm.status === 200 && hasAll, 'T7 /sitemap.xml lists all pages')
  const rb = await req('/robots.txt')
  check(rb.status === 200 && rb.text.includes('Allow: /') && rb.text.includes('Sitemap:'), 'T7 /robots.txt')
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`)
  process.exit(1)
}
console.log('\nAll agent-ready checks passed!')
