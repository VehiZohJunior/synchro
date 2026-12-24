import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// On capte très tôt le signal « cette appli peut être installée » (il peut arriver avant que React
// n'affiche le bouton). Le bouton « Installer l'application » de l'espace client le réutilise.
window.__pwaPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  window.__pwaPrompt = e;
  window.dispatchEvent(new Event("pwa-prompt-ready"));
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// MON ESPACE PERSO s'ouvre aussi sans réseau (appli Android, écran d'accueil du téléphone).
if (import.meta.env.PROD && "serviceWorker" in navigator && /^\/espace(\/|$)/.test(window.location.pathname)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/espace" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        const envoyer = () => {
          const fichiers = performance.getEntriesByType("resource").map((r) => new URL(r.name).pathname).filter((p) => p.startsWith("/assets/"));
          reg.active?.postMessage({ type: "garder", fichiers });
        };
        envoyer();
        setTimeout(envoyer, 8000);
      })
      .catch(() => {});
  });
}
