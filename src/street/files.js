// Brings the street's files, counting the bytes, so that the wait shows how
// far it really is. Knows nothing of three.js: it starts before that arrives.

export class MissingFile extends Error {
  constructor(name) {
    super(`could not load ${name}`)
    this.file = name
  }
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms))

async function bring(url, get, signal, onRead) {
  const answer = await get(url, { signal })
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
  const type = answer.headers.get('content-type') ?? ''
  const reader = answer.body.getReader(), parts = []
  for (let read = 0; ;) {
    const { done, value } = await reader.read()
    if (done) return new Blob(parts, { type })
    parts.push(value)
    onRead(read += value.length)
  }
}

// `list` is [{ name, url, size }] in the order wanted; a few come at a time, so
// that the first ones are whole early instead of all of them at the end. Each
// gets a second chance. `onBytes` hears the share of the whole, from 0 to 1.
export async function fetchAll(list, { onBytes = () => {}, onFile = () => {}, get = fetch, atOnce = 6, wait = 700 } = {}) {
  const total = list.reduce((sum, f) => sum + f.size, 0)
  const got = new Map(list.map((f) => [f.name, 0])), files = new Map(), stop = new AbortController()
  const count = (f, bytes) => {
    if (bytes <= got.get(f.name)) return // a second try begins again; what is shown does not
    got.set(f.name, bytes)
    let sum = 0
    for (const n of got.values()) sum += n
    onBytes(files.size === list.length ? 1 : Math.min(0.999, sum / total))
  }
  const queue = [...list]
  const worker = async () => {
    for (let f; (f = queue.shift()) && !stop.signal.aborted;) {
      const read = (bytes) => count(f, Math.min(bytes, f.size - 1))
      const file = await bring(f.url, get, stop.signal, read)
        .catch(async (e) => {
          if (stop.signal.aborted) throw e
          await pause(wait)
          return bring(f.url, get, stop.signal, read)
        })
        .catch(() => { throw new MissingFile(f.name) })
      files.set(f.name, file)
      count(f, f.size)
      onFile(f.name)
    }
  }
  try {
    await Promise.all(Array.from({ length: atOnce }, worker))
  } catch (e) {
    stop.abort()
    throw e
  }
  return files
}
