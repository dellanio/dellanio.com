import * as THREE from 'three'

// Everything the renderer does differently in each room.
//
// look   development of the picture: exposure and eye adaptation (key and range
//        of the gain), white balance, contrast, glare, thickness of the air...
// probe  where reflections are captured from, and what closes the open side of
//        the set behind the camera: a wall colour and panes [x, y, w, h, colour]
// lamps  radius in metres of the ceiling lamps, for how soft their shadows get
const v3 = (...a) => new THREE.Vector3(...a)

export const ROOMS = {
  day: {
    look: {
      // Whites are balanced to white; the colour of the room is in its paint, not in the light.
      exposure: 4.4, key: 0.155, range: new THREE.Vector2(0.92, 1.45), balance: v3(0.88, 1, 1.12),
      contrast: 1.56, saturation: 1.36, glare: 0.04, vignette: 0.4, grain: 0.012, sharpen: 0.12, density: 0.0009, shutter: 0.5,
    },
    haze: v3(0.055, 0.055, 0.052),
    probe: {
      at: [0.6, 1.45, 2.1], wall: [0.153, 0.138, 0.11],
      panes: [[-3.45, 1.7, 4.2, 2.3, [0.62, 0.66, 0.72]], [1.25, 1.7, 4.2, 2.3, [0.62, 0.66, 0.72]]],
    },
    lamps: 0.05,
  },
  night: {
    look: {
      exposure: 3.3, key: 0.115, range: new THREE.Vector2(0.85, 1.75), balance: v3(0.97, 1, 1.1),
      contrast: 1.34, saturation: 1.08, glare: 0.06, vignette: 0.5, grain: 0.016, sharpen: 0.12, density: 0.0034, shutter: 0.5,
    },
    haze: v3(0.03, 0.022, 0.014),
    probe: {
      at: [1.4, 1.5, 0.9], wall: [0.03, 0.021, 0.011],
      // the rest of the bar behind the camera: two pendants and the street door
      panes: [[-2.6, 2.35, 0.5, 0.25, [9, 5.4, 2.2]], [1.9, 2.35, 0.5, 0.25, [9, 5.4, 2.2]], [-5.6, 1.25, 1.6, 2.3, [0.05, 0.07, 0.12]]],
    },
    lamps: 0.25,
  },
}

export const roomAt = (t) => (t < 0.5 ? 'day' : 'night')

// The look on the way from one room to the other.
const mixed = {}
export function lookAt(t) {
  const { day: { look: a }, night: { look: b } } = ROOMS
  for (const k in a) mixed[k] = a[k].isVector2 || a[k].isVector3 ? (mixed[k] ??= a[k].clone()).lerpVectors(a[k], b[k], t) : a[k] + (b[k] - a[k]) * t
  return mixed
}
