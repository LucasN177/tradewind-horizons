import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import { registerServiceWorker } from './pwa.ts';
import { setUpdateHandler } from './state/session.ts';
import { useGameStore } from './state/store.ts';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

const update = registerServiceWorker(() => useGameStore.setState({ updateAvailable: true }));
if (update) setUpdateHandler(update);
