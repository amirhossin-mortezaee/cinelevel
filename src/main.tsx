import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './styles-v2-base.css';
import './styles-v2-screens.css';
import './styles-v2-overlays.css';
import App from './App';
import { registerPWA } from './lib/pwa';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerPWA();
