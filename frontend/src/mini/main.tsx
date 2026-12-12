import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/montserrat';
import '../styles/tokens.css';
import '../index.css';
import './mini.css';
import ErrorBoundary from '../shared/ui/ErrorBoundary';
import { initTheme } from '../shared/theme/theme';
import MiniTimer from './MiniTimer';

initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <MiniTimer />
    </ErrorBoundary>
  </StrictMode>,
);
