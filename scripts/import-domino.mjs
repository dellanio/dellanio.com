// Build a snapshot of the game without modifying its source checkout.
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const source = resolve(process.argv[2] || 'D:/projetos-openbot/domino-3d')
const site = fileURLToPath(new URL('../', import.meta.url))
const destination = join(site, 'public/arcade/dellgames/domino-3d')
const cover = join(site, 'public/arcade/covers/dellgames')
const temporary = await mkdtemp(join(tmpdir(), 'dellgames-domino-'))

try {
  execFileSync(process.execPath, [join(source, 'node_modules/typescript/bin/tsc'), '--noEmit', '-p', join(source, 'tsconfig.json')], { stdio: 'inherit' })
  const { build } = await import(pathToFileURL(join(source, 'node_modules/vite/dist/node/index.js')).href)
  await build({
    root: source,
    configFile: join(source, 'vite.config.ts'),
    configLoader: 'native',
    base: './',
    build: { outDir: join(temporary, 'game'), emptyOutDir: true },
  })
  // Require the entry point and audio attribution before replacing the snapshot.
  await readFile(join(temporary, 'game/index.html'))
  await readFile(join(temporary, 'game/audio/ATTRIBUTION.txt'))
  const logo = await readFile(join(source, 'src/assets/domino-3d-logo.png'))
  await rm(destination, { recursive: true, force: true })
  await cp(join(temporary, 'game'), destination, { recursive: true })
  await mkdir(cover, { recursive: true })
  await writeFile(join(cover, 'domino-3d.png'), logo)
  const entry = await readFile(join(destination, 'index.html'))
  await writeFile(join(destination, 'import-info.json'), JSON.stringify({
    repository: 'https://github.com/dellanio/game-domino-3D',
    imported_at: new Date().toISOString(),
    entry_sha256: createHash('sha256').update(entry).digest('hex'),
    update: 'node scripts/import-domino.mjs <source-directory>',
  }, null, 2) + '\n')
  console.log(`Dominó 3D imported into ${destination}`)
} finally {
  await rm(temporary, { recursive: true, force: true })
}
