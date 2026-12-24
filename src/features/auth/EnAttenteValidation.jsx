import { useEffect } from "react";
import { logout } from "../../lib/auth";

// Écran calme affiché au client juste après son inscription, tant que son espace n'est pas ouvert.
// Il se revérifie tout seul : dès que l'accès est accordé, l'appli s'ouvre sur le tableau de bord.
export function EnAttenteValidation({ prenom, onRafraichir }) {
  useEffect(() => {
    const t = setInterval(() => onRafraichir?.(), 20000);
    const surRetour = () => onRafraichir?.();
    document.addEventListener("visibilitychange", surRetour);
    window.addEventListener("focus", surRetour);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", surRetour);
      window.removeEventListener("focus", surRetour);
    };
  }, [onRafraichir]);

  return (
    <div style={{ padding: "26px clamp(16px,4vw,40px) 44px", maxWidth: 560, margin: "0 auto" }}>
      <style>{`@keyframes synchro-respire { 0%,100% { transform:scale(1); opacity:.85 } 50% { transform:scale(1.06); opacity:1 } }`}</style>
      <div
        style={{
          background: "#F6F4EF",
          color: "#1C2321",
          borderRadius: 22,
          padding: "42px clamp(24px,5vw,48px)",
          textAlign: "center",
          boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
          fontFamily: "'Inter', sans-serif",
          lineHeight: 1.6,
        }}
      >
        <div
          aria-hidden="true"
          style={{
            width: 72,
            height: 72,
            margin: "0 auto 22px",
            borderRadius: "50%",
            background: "rgba(74,107,80,0.14)",
            border: "2px solid rgba(74,107,80,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            animation: "synchro-respire 2.6s ease-in-out infinite",
          }}
        >
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#4A6B50" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        </div>
        <h1 style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: "clamp(23px,3vw,29px)", margin: "0 0 10px" }}>
          {prenom ? `Bienvenue, ${prenom}.` : "Bienvenue."}
        </h1>
        <p style={{ color: "#4B5552", fontSize: 15, margin: "0 0 8px" }}>Votre inscription est bien reçue.</p>
        <p style={{ color: "#4B5552", fontSize: 15, margin: "0 0 22px" }}>
          Vous aurez accès à votre espace très bientôt. Vous pouvez fermer cette page : votre espace s'ouvrira tout seul à votre
          prochaine visite, dès qu'il sera prêt.
        </p>
        <button
          type="button"
          onClick={() => onRafraichir?.()}
          style={{
            padding: "12px 22px",
            borderRadius: 10,
            border: "1.5px solid rgba(28,35,33,0.35)",
            background: "transparent",
            color: "#1C2321",
            font: "700 14.5px 'Inter', sans-serif",
            cursor: "pointer",
          }}
        >
          Vérifier maintenant
        </button>
        <p style={{ marginTop: 20, fontSize: 13 }}>
          <button
            type="button"
            onClick={() => logout()}
            style={{ background: "none", border: "none", padding: 0, color: "#A34A0B", font: "600 13.5px 'Inter', sans-serif", textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer" }}
          >
            Se déconnecter
          </button>
        </p>
      </div>
    </div>
  );
}
