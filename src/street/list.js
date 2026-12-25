import sizes from 'virtual:street-sizes'

// Everything the street loads, in the order it is wanted: the houses as the
// drawing shows them, from the middle outwards, then the ground, then surfaces.
const glob = import.meta.glob(['./models/*.glb', './maps/**/*.{webp,jpg}'], { eager: true, query: '?url', import: 'default' })
const ORDER = [5, 6, 7, 4, 8, 3, 9, 2, 10, 1, 11, 12]

const NORTH = /^(ginasio|palacio|praca|fundo)[._]/ // the school, the palace, their square and what stands behind: not needed to open the street

// The lighter copies in maps/low (bake/maps.py low) take the place of the full ones.
function choose(light) {
  const found = new Map()
  for (const [path, url] of Object.entries(glob)) {
    const low = path.includes('/low/'), name = path.split('/').pop()
    if (low && !light || !low && light && glob[`./maps/low/${name}`]) continue
    found.set(name, { name, url, size: sizes[path] })
  }
  return found
}
export function streetFiles(light) {
  const found = choose(light), first = ORDER.flatMap((n) => [`casa${n}.glb`, `casa${n}_wear.webp`])
  return [...first, 'rua.glb', 'vizinhas.glb', ...found.keys()].filter((n, i, all) => found.has(n) && !NORTH.test(n) && all.indexOf(n) === i).map((n) => found.get(n))
}
export const northFiles = (light) => [...choose(light).values()].filter(({ name }) => NORTH.test(name))

// Which of the drawing's houses are here once these files are.
export const houseFiles = (house) => [`${house}.glb`, `${house}_wear.webp`]
