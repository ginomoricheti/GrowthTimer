import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/montserrat'
import './styles/tokens.css'
import './index.css'
import App from './app/App'
import ErrorBoundary from './shared/ui/ErrorBoundary'
import { initTheme } from './shared/theme/theme'

// Before the first render, so the page never flashes the wrong theme.
initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
