import { Group, WebGLRenderTarget } from 'three'

// Pass the real scene for lighting, but only submit visible meshes from the
// requested subtree. A temporary placeholder might be disposed while linking.
export async function compileRoom({ gl, scene, camera }, root = scene) {
  const batch = new Group()
  function collect(node) {
    if ((!node.visible && !(root !== scene && node.userData.morph)) || node.userData.temporary) return
    if (node.isMesh || node.isPoints || node.isLine) batch.children.push(node)
    else node.children.forEach(collect)
  }
  collect(root)
  const target = new WebGLRenderTarget(1, 1)
  const previous = gl.getRenderTarget()
  try {
    gl.setRenderTarget(target)
    // Restore the framebuffer immediately, before waiting for the GPU.
    return gl.compileAsync(batch, camera, scene)
  } finally {
    gl.setRenderTarget(previous)
    target.dispose()
  }
}
