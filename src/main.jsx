import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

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
