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
  // Mise à jour reçue directement : si une nouvelle version s'installe pendant que l'appli est ouverte,
  // on recharge une fois pour l'appliquer aussitôt. On ne le fait pas à la toute première installation
  // (pas encore de version active) pour ne pas déranger le premier écran « Créer mon compte ».
  const avaitDejaUneVersion = !!navigator.serviceWorker.controller;
  let rechargement = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!avaitDejaUneVersion || rechargement) return;
    rechargement = true;
    window.location.reload();
  });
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
