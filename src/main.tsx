import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { registerServiceWorker, installReloadGuards } from './services/pwa'
import { AppErrorBoundary } from './shell/AppErrorBoundary'

registerServiceWorker(() => { window.dispatchEvent(new CustomEvent('hbc:sw-update')) })
installReloadGuards()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
