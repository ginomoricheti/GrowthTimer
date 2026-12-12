import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/montserrat';
import '../styles/tokens.css';
import './landing.css';
import ErrorBoundary from '../shared/ui/ErrorBoundary';
import { initTheme } from '../shared/theme/theme';
import Landing from './Landing';

// Same theme switch as the app: it follows the system unless the visitor picks one.
initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <Landing />
    </ErrorBoundary>
  </StrictMode>,
);
