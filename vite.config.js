import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { seo } from './seo.js'

const FEED = 'https://medium.com/feed/@dellanio'
const CACHE = new URL('./src/medium-posts.json', import.meta.url)
const VIRTUAL = 'virtual:medium-posts'

// Latest Medium articles for the "Sobre" panel, read from the RSS feed when the
// dev server starts or the site is built. The last good list is kept in
// src/medium-posts.json, used when Medium can't be reached.
function mediumPosts() {
  const decode = (s) =>
    s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim()
  const fetchPosts = async () => {
    const res = await fetch(FEED, { headers: { 'User-Agent': 'Mozilla/5.0 dellanio.com build' } })
    if (!res.ok) throw new Error(`Medium feed: HTTP ${res.status}`)
    const xml = await res.text()
    const posts = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 5).map(([, item]) => ({
      title: decode(item.match(/<title>([\s\S]*?)<\/title>/)[1]),
      href: decode(item.match(/<link>([\s\S]*?)<\/link>/)[1]).replace(/\?source=.*$/, ''),
      date: new Date(item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)[1]).toISOString().slice(0, 10),
    }))
    if (!posts.length) throw new Error('Medium feed: no items')
    fs.writeFileSync(CACHE, JSON.stringify(posts, null, 2) + '\n')
    return posts
  }
  return {
    name: 'medium-posts',
    resolveId: (id) => (id === VIRTUAL ? '\0' + VIRTUAL : null),
    async load(id) {
      if (id !== '\0' + VIRTUAL) return null
      let posts
      try {
        posts = await fetchPosts()
      } catch (e) {
        this.warn(`${e.message}, using the cached list`)
        posts = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : []
      }
      return `export default ${JSON.stringify(posts)}`
    },
  }
}

// How many bytes each file of the street has, so that the wait can say how much
// has come: servers and proxies don't always tell.
function streetSizes() {
  const id = 'virtual:street-sizes', street = new URL('./src/street/', import.meta.url)
  return {
    name: 'street-sizes',
    resolveId: (name) => (name === id ? '\0' + id : null),
    load(name) {
      if (name !== '\0' + id) return null
      const files = ['models', 'maps', 'maps/low'].flatMap((dir) => fs.readdirSync(new URL(dir, street)).filter((f) => /\.(glb|webp|jpg)$/.test(f)).map((f) => `${dir}/${f}`))
      return `export default ${JSON.stringify(Object.fromEntries(files.map((f) => [`./${f}`, fs.statSync(new URL(f, street)).size])))}`
    },
  }
}

// The server lets browsers keep rua.html, but not index.html. So the office calls
// the street by the version written here, which changes with any of the files.
function streetVersion() {
  return {
    name: 'street-version',
    transformIndexHtml: {
      order: 'post',
      handler(html, { path, bundle }) {
        if (path !== '/index.html' || !bundle) return
        const page = fs.readFileSync(new URL('./rua.html', import.meta.url))
        const content = createHash('sha256').update(Object.keys(bundle).filter((f) => f.startsWith('assets/')).sort().join()).update(page).digest('hex').slice(0, 8)
        return [{ tag: 'meta', attrs: { name: 'street', content }, injectTo: 'head' }]
      },
    },
  }
}

// Development only: receives a room's path-traced light from ?bake (see
// src/scene/render/bake/bake.js) and stores it next to the code that reads it.
const BAKED = ['office', 'boteco'].flatMap((room) => [`${room}.webp`, `${room}.bin`, `${room}.json`])
function lightBake() {
  return {
    name: 'light-bake',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__gi/', (req, res) => {
        const name = req.url.slice(1)
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
        if (req.method !== 'POST' || !local || !BAKED.includes(name)) return res.writeHead(400).end()
        const parts = []
        req.on('data', (part) => parts.push(part))
        req.on('end', () => {
          const dir = new URL('./src/scene/render/gi/', import.meta.url)
          fs.mkdirSync(dir, { recursive: true })
          fs.writeFileSync(new URL(name, dir), Buffer.concat(parts))
          res.end('ok')
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), mediumPosts(), seo([mediumPosts()]), lightBake(), streetSizes(), streetVersion()],
  build: {
    rollupOptions: { input: { index: 'index.html', rua: 'rua.html' } },
    // The street reads its files itself, and a strict page may not read one written into the program.
    assetsInlineLimit: (file) => (file.includes('/src/street/') ? false : undefined),
  },
  server: { port: 5173, watch: { ignored: ['**/src/scene/render/gi/**'] } },
})
