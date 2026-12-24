import * as THREE from 'three'

// Amber long-neck after the reference photo: straight body with a bead under
// the shoulder and another above the heel, rounded shoulder, long tapering
// neck, a ring and the crown finish, and a crimped cap.
// Profile traced from the photo in its pixels (radius, height from the
// photo's top), scaled to a 29 cm bottle.
export const PX = 0.29 / 1435
const profile = (points) => points.map(([r, y]) => new THREE.Vector2(r * PX, (1450 - y) * PX))
export const BOTTLE_PROFILE = profile([
  [0, 1450], [185, 1450], [203, 1436], [207, 1405], [207, 1300], [203, 1292], [207, 1284], [207, 760], [202, 752],
  [207, 744], [205, 680], [196, 630], [178, 590], [150, 560], [118, 540], [98, 520], [90, 450], [80, 330], [72, 200],
  [68, 150], [75, 135], [82, 116], [80, 96], [68, 82], [66, 70], [74, 58], [0, 58],
])
export const CAP_Y = (1450 - 37) * PX

// Bottles seen by the dozen: behind the cooler's glass and in the crates.
const once = {}
export const stock = {
  get bottle() { // smooth, no beads
    return (once.bottle ??= new THREE.LatheGeometry(profile([
      [170, 1450], [205, 1436], [207, 1400], [207, 740], [203, 665], [188, 608], [150, 560], [108, 528], [90, 450], [80, 330], [70, 160], [80, 128], [78, 92], [66, 72],
    ]), 16))
  },
  get neck() {
    return (once.neck ??= new THREE.LatheGeometry(profile([[207, 900], [207, 740], [196, 630], [150, 560], [98, 520], [80, 330], [70, 160], [80, 116], [68, 72]]), 12))
  },
  get cap() {
    return (once.cap ??= new THREE.LatheGeometry(profile([[93, 80], [90, 62], [84, 28], [74, 18], [0, 16]]), 14))
  },
  get foil() { // the coloured paper round the neck, under the cap
    return (once.foil ??= new THREE.LatheGeometry(profile([[91, 440], [84, 330], [73, 160], [84, 130], [82, 94], [93, 80], [90, 62], [84, 28], [74, 18], [0, 16]]), 14))
  },
}
const material = {}
export const stockGlass = () => (material.glass ??= new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.06 }))
export const stockCap = () => (material.cap ??= new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.55, roughness: 0.38 }))
