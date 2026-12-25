// node --test src/imports.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

// Vite tries these endings in this order. Windows does not tell capitals apart, so
// there './Credits' finds credits.js before Credits.jsx, and the build breaks.
const ENDINGS = ['', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json']
const src = import.meta.dirname

test('every import finds the same file on Windows', () => {
  const wrong = []
  for (const name of fs.readdirSync(src, { recursive: true }).filter((f) => /\.jsx?$/.test(f))) {
    const file = path.join(src, name)
    for (const [, spec] of fs.readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"?]+)['"]/g)) {
      const want = path.resolve(path.dirname(file), spec)
      if (!fs.existsSync(path.dirname(want))) continue
      const near = fs.readdirSync(path.dirname(want), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name), base = path.basename(want)
      const here = ENDINGS.map((e) => base + e).find((f) => near.includes(f))
      const there = ENDINGS.map((e) => near.find((f) => f.toLowerCase() === (base + e).toLowerCase())).find(Boolean)
      if (here !== there) wrong.push(`${name}: ${spec} is ${here}, on Windows ${there}`)
    }
  }
  assert.deepEqual(wrong, [])
})
