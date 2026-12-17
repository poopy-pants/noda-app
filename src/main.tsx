import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { AudienceApp } from './ui/PitchMode'

// The Pitch slides window on a second display loads the same page with ?pitch=audience
const audience = new URLSearchParams(location.search).get('pitch') === 'audience'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {audience ? <AudienceApp /> : <App />}
  </StrictMode>,
)
