import { LINE, SCHOOL } from './walk.js'

// The five places with a story: where one stands to hear it, which way one looks
// (`turn`, to the right from facing the houses, in degrees), and how far ahead and
// how high its crystal hangs. The palace and the school are too far to be walked to:
// `there` is where one stands once taken to them (Street.jsx) and where their crystals hang then, and
// the rest what one sees until their models have come.
export const STOPS = [
  { id: 'nome', x: -46, turn: 142, pitch: 4, ahead: 6.5, high: 2.1 }, // the sun over the river
  { id: 'palacete', x: -10.15, turn: 0, pitch: 11, ahead: 15, high: 3.3 }, // its door
  { id: 'ponte', x: 39, turn: 118, pitch: 2, ahead: 7, high: 2 }, // the bridge
  { id: 'assembleia', x: 52, turn: 64, pitch: 7, ahead: 13, high: 3.5, there: { line: SCHOOL, x: 238, turn: -17, pitch: 13, crystal: [220.8, 5, 1] } }, // its dome, down the street
  { id: 'ginasio', x: 54, turn: 78, pitch: 6, ahead: 9, high: 2.3, there: { line: SCHOOL, x: SCHOOL.start, turn: 9, pitch: 6, crystal: [296.3, 7.4, 3] } }, // the street going on
]

const rad = (d) => d * Math.PI / 180

export const crystalAt = ({ x, turn, ahead, high }) => [x + Math.sin(rad(turn)) * ahead, high, LINE.z - Math.cos(rad(turn)) * ahead]

const PANEL = 404 // its width and margin; under SHEET pixels it covers the lower part instead (street.css)
export const SHEET = 640

// Where to look so that the subject stands in what the panel leaves free; without
// one, straight at it.
export function aim({ turn, pitch }, slope, width, height, panel = true) {
  if (!panel) return { turn: rad(turn), pitch: rad(pitch) }
  const right = width > SHEET ? PANEL / height * slope : 0, down = width > SHEET ? 0 : 0.42 * slope
  return { turn: rad(turn) + Math.atan(right), pitch: rad(pitch) - Math.atan(down) }
}
