import { smooth } from '../state.js'

// How the dog moves, apart from his bones (caramelo.js) so that it can be tested.
// Awake he lies with his head up, looking round and blinking; every so often
// he puts it down on his paws and dozes. Time runs in seconds from waking.
const AWAKE = 52, DOZE = 19, SINK = 3.2, RISE = 2
export const cycle = AWAKE + DOZE
// when, how far he turns his head, how far he nods: he moves there, and stays until the next
const GLANCES = [[0, 0, 0], [5, 0.3, 0.03], [10.5, -0.22, -0.02], [17, 0.02, 0.05], [24, -0.34, 0.02], [29, 0.12, -0.03], [36, 0.3, 0.06], [42, 0, 0]]
const ramp = (t, start, end) => smooth((t - start) / (end - start))

// `heed` (0 to 1): how much of him is looking at whoever called.
export function live(pose, t, heed) {
  const down = ramp(t, AWAKE, AWAKE + SINK) * (1 - ramp(t, cycle - RISE, cycle))
  let i = GLANCES.length - 1
  while (GLANCES[i][0] > t) i--
  const [at, a, b] = GLANCES[i], [, a0, b0] = GLANCES[Math.max(i - 1, 0)]
  const k = smooth((t - at) / 1.3), turn = a0 + (a - a0) * k, nod = b0 + (b - b0) * k
  let blink = 0
  for (const [every, shift] of [[4.7, 1.3], [7.9, 3.1]]) blink = Math.max(blink, 1 - Math.abs(((t + shift) % every) - 0.11) / 0.11)
  const drowsy = ramp(t, AWAKE - 5, AWAKE + 1.6) * (1 - ramp(t, cycle - 2.1, cycle - 1.5))
  const open = (1 - Math.max(0, blink)) * (1 - drowsy) * 0.92
  const twitch = Math.exp(-(((t % 13.7) - 6) ** 2) * 9) * 0.12
  // called, he lifts his head and tilts it at you
  pose((0.74 + 0.2 * heed) * (1 - down), (turn * (1 - heed)) * (1 - down), (nod - 0.05 * heed) * (1 - down), Math.max(open, heed * (1 - drowsy)), twitch + 0.1 * heed, 0.2 * heed)
}

export const rest = () => ({ t: 0, heed: 0, speed: 0, looks: 0 })

// Someone calls him. Asleep, or on the way there, he gets up from where his head
// is; awake, he looks at them for a while.
export function call(dog) {
  if (dog.t < AWAKE) dog.looks = 2.8
  else if (dog.t < cycle - RISE) dog.t = cycle - RISE * Math.min(1, (dog.t - AWAKE) / SINK)
}

export function advance(dog, step) {
  dog.t = (dog.t + step) % cycle
  dog.looks = Math.max(0, dog.looks - step)
  // a spring without bounce: gradual from wherever he is, also when called again
  const want = dog.looks > 0 ? 1 : 0, pull = 3.2, fade = Math.exp(-pull * step)
  const off = dog.heed - want, drift = (dog.speed + pull * off) * step
  dog.heed = want + (off + drift) * fade
  dog.speed = (dog.speed - pull * drift) * fade
}
export const show = (pose, dog) => live(pose, dog.t, dog.heed)
