import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/globals.css';
import App from './App';

// Register PWA service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Handled automatically by vite-plugin-pwa
  });
}

// Apply stored theme before first render to avoid flash
// const storedTheme = localStorage.getItem('theme');
// const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
// document.documentElement.setAttribute(
//   'data-theme',
//   storedTheme ?? (prefersDark ? 'dark' : 'light'),
// );

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
