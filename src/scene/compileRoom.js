import { Group, WebGLRenderTarget } from 'three'

// Pass the real scene for lighting, but only submit visible meshes from the
// requested subtree. A temporary placeholder might be disposed while linking.
// Objects waiting hidden for their turn (Morph) are left out of the whole scene
// and included in anything smaller.
// `few` hands over that many materials per frame, so that the graphics process
// can keep drawing the current room while it reads them in.
export async function compileRoom({ gl, scene, camera }, root = scene, few = Infinity) {
  const batch = new Group()
  function collect(node) {
    if ((!node.visible && !(root !== scene && node.userData.morph)) || node.userData.temporary) return
    if (node.isMesh || node.isPoints || node.isLine) batch.children.push(node)
    else node.children.forEach(collect)
  }
  collect(root)
  const compile = (group) => {
    const target = new WebGLRenderTarget(1, 1)
    const previous = gl.getRenderTarget()
    try {
      gl.setRenderTarget(target)
      // Restore the framebuffer immediately, before waiting for the GPU.
      return gl.compileAsync(group, camera, scene)
    } finally {
      gl.setRenderTarget(previous)
      target.dispose()
    }
  }
  if (few === Infinity) return compile(batch)
  const byMaterial = new Map()
  for (const mesh of batch.children) byMaterial.set(mesh.material, [...(byMaterial.get(mesh.material) ?? []), mesh])
  const queue = [...byMaterial.values()], pending = []
  while (queue.length) {
    const group = new Group()
    group.children.push(...queue.splice(0, few).flat())
    pending.push(compile(group))
    await new Promise(requestAnimationFrame)
  }
  await Promise.all(pending)
}
