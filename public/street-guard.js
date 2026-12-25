// Even the street's own program may fail to come: then rua.html says so. In a file
// of its own because the live site's rules refuse code written into the page.
addEventListener('error', (e) => {
  if (e.target.tagName !== 'SCRIPT') return
  const show = () => { document.getElementById('trouble').hidden = false }
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', show) : show()
}, true)
addEventListener('click', (e) => { if (e.target.id === 'again') location.reload() })
