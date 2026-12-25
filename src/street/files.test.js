// node --test src/street/files.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchAll, MissingFile } from './files.js'

const list = ['a', 'b', 'c', 'd'].map((name, i) => ({ name, url: `/${name}`, size: 100 * (i + 1) }))
const size = (url) => list.find((f) => f.url === url).size
const answer = (url, bytes = size(url)) => new Response(new ReadableStream({
  start(c) { for (let left = bytes; left > 0; left -= 40) c.enqueue(new Uint8Array(Math.min(40, left))); c.close() },
}))

test('the share grows, never goes back, and is 1 only when all is here', async () => {
  const shares = [], names = []
  const files = await fetchAll(list, { get: async (u) => answer(u), onBytes: (s) => shares.push([s, names.length]), onFile: (n) => names.push(n), atOnce: 2 })
  assert.equal(files.size, 4)
  assert.equal(files.get('c').size, 300)
  shares.forEach(([s], i) => assert.ok(!i || s >= shares[i - 1][0]))
  assert.equal(shares.at(-1)[0], 1)
  assert.equal(shares.filter(([s]) => s === 1).length, 1)
  assert.deepEqual([...names].sort(), ['a', 'b', 'c', 'd'])
})

test('one failure is forgiven, and what was counted is not counted twice', async () => {
  let failed = false
  const shares = []
  await fetchAll(list, {
    wait: 1, onBytes: (s) => shares.push(s),
    get: async (u) => (u === '/b' && !failed ? ((failed = true), new Response(null, { status: 503 })) : answer(u)),
  })
  assert.ok(failed)
  assert.equal(shares.at(-1), 1)
  assert.ok(shares.every((s, i) => s <= 1 && (!i || s >= shares[i - 1])))
})

test('two failures name the file and stop the others', async () => {
  let signal
  await assert.rejects(
    fetchAll(list, { wait: 1, get: async (u, o) => { signal = o.signal; if (u === '/c') throw new TypeError('offline'); return answer(u) } }),
    (e) => e instanceof MissingFile && e.file === 'c',
  )
  assert.ok(signal.aborted)
})

test('a file larger than expected does not pass the end', async () => {
  const shares = []
  await fetchAll(list, { get: async (u) => answer(u, size(u) * 3), onBytes: (s) => shares.push(s) })
  assert.ok(shares.every((s) => s <= 1))
  assert.equal(shares.at(-1), 1)
})
