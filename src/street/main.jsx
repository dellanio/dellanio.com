import '../scene/shaderSafety' // before any material compiles
import '../scene/render/shading'
import './shading'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { Street } from './Street'
import './street.css'

createRoot(document.getElementById('root')).render(<Street />)
