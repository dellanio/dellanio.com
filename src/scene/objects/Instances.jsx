import React, { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

// Many copies of one mesh in a single draw: items = [{ at, turn, tilt, scale, color }].
export function Instances({ geometry, material, items, castShadow = true }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach(({ at, turn = 0, tilt = [0, 0], scale = 1, color }, i) => {
      o.position.set(...at)
      o.rotation.set(tilt[0], turn, tilt[1])
      o.scale.setScalar(scale)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      if (color) ref.current.setColorAt(i, c.set(color))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items])
  // colours exist from the first render, so the shader is not compiled twice
  const colors = useMemo(() => (items[0].color ? new THREE.InstancedBufferAttribute(new Float32Array(items.length * 3).fill(1), 3) : null), [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} instanceColor={colors} castShadow={castShadow} receiveShadow />
}
