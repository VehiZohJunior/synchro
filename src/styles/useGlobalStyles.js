import { useEffect } from "react";

const RESPONSIVE_STYLE_ID = "synchro-responsive";
export function useResponsiveStyles() {
  useEffect(() => {
    if (document.getElementById(RESPONSIVE_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = RESPONSIVE_STYLE_ID;
    style.textContent = `
      @media (max-width: 760px) {
        .synchro-header { padding: 8px 0 !important; }
        .synchro-header img { height: 130px !important; }
        .synchro-coach-shell { flex-direction: column !important; min-height: 0 !important; }
        .synchro-sidebar { width: 100% !important; flex-direction: column; padding: 16px !important; }
        .synchro-nav-row { flex-direction: row !important; flex-wrap: wrap !important; gap: 6px !important; }
        .synchro-nav-row button { width: auto !important; flex: 1 1 auto; }
        .synchro-content { padding: 20px !important; }
        .synchro-grid-2 { grid-template-columns: 1fr !important; }
        .synchro-grid-auto { grid-template-columns: 1fr 1fr !important; }
        .synchro-gate-cards { flex-direction: column !important; align-items: center !important; }
        .synchro-gate-cards > button { width: 100% !important; max-width: 320px; }
        .synchro-row-actions { flex-wrap: wrap !important; }
        .synchro-toolbar { flex-direction: column !important; align-items: stretch !important; }
        .synchro-toolbar select { width: 100% !important; }
        .synchro-grid-3 { grid-template-columns: 1fr !important; }
        .synchro-grid-4 { grid-template-columns: 1fr 1fr !important; }
        .synchro-hide-mobile { display: none !important; }
        .synchro-niveau-ligne { grid-template-columns: 1fr 70px !important; }
        .synchro-niveau-ligne > :nth-child(2) { grid-column: 1 / -1; grid-row: 2; }
        .synchro-fiche { grid-template-columns: 1fr !important; }
        .synchro-fiche dd { margin-bottom: 6px !important; }
        .synchro-nav-titre { display: none; }
      }
      @media (min-width: 761px) and (max-width: 1100px) {
        .synchro-grid-4 { grid-template-columns: 1fr 1fr !important; }
        .synchro-grid-3 { grid-template-columns: 1fr 1fr !important; }
      }
      @media (max-width: 420px) {
        .synchro-header img { height: 90px !important; }
        .synchro-grid-auto { grid-template-columns: 1fr !important; }
      }
    `;
    document.head.appendChild(style);
  }, []);
}

const FONT_IMPORT_ID = "synchro-fonts";
export function useFonts() {
  useEffect(() => {
    if (document.getElementById(FONT_IMPORT_ID)) return;
    const link = document.createElement("link");
    link.id = FONT_IMPORT_ID;
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap";
    document.head.appendChild(link);
  }, []);
}
