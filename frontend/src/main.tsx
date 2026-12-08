import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/lexend-deca'
import '@fontsource-variable/quicksand'
import '@fontsource-variable/montserrat'
import './index.css'
import App from './app/App'
import ErrorBoundary from './shared/ui/ErrorBoundary'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
