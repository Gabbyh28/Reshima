import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/global.css';

// A new version is applied the next time the app leaves the screen, never in the middle of
// typing (the page reloads, and everything written is already safe in IndexedDB).
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void updateSW(true);
    });
  },
});

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
