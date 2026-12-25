import '../scene/shaderSafety' // before any material compiles
import '../scene/render/shading'
import './shading'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { Street } from './Street'

class Guard extends React.Component {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidCatch(e) { this.props.onError(e) }
  render() { return this.state.broken ? null : this.props.children }
}

export const mount = (root, props) => createRoot(root).render(<Guard onError={props.onError}><Street {...props} /></Guard>)
