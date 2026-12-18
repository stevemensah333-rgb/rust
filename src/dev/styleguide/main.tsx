// Dev-only entry: served at /styleguide by the Vite dev server, never built.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../styles/fonts.css'
import '../../styles/tokens.css'
import '../../styles/components.css'
import './styleguide.css'
import { StyleGuide } from './StyleGuide'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StyleGuide />
  </StrictMode>,
)
