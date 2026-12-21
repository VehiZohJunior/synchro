import { TOKENS } from "../../styles/tokens";

export function RoleGate({ onChooseCoach, onChooseClient }) {
  return (
    <div style={{ minHeight: 620, display: "flex", alignItems: "center", justifyContent: "center", background: TOKENS.ink, borderRadius: 20, padding: 24 }}>
      <div style={{ textAlign: "center", maxWidth: 520 }}>
        <p style={{ color: "rgba(246,244,239,0.62)", fontSize: 14, marginTop: 8, marginBottom: 34 }}>
          Deux espaces distincts : votre atelier de coach, et le tableau de bord que chaque client consulte.
        </p>
        <div className="synchro-gate-cards" style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap" }}>
          <button
            onClick={onChooseCoach}
            style={{ width: 220, padding: "26px 20px", borderRadius: 16, border: "1px solid rgba(226,113,29,0.4)", background: "rgba(226,113,29,0.1)", cursor: "pointer", textAlign: "left" }}
          >
            <div style={{ fontSize: 22, marginBottom: 10 }}>◆</div>
            <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 17, color: TOKENS.paper }}>Espace Coach</div>
            <div style={{ fontSize: 12.5, color: "rgba(246,244,239,0.62)", marginTop: 6, lineHeight: 1.5 }}>
              Votre productivité personnelle + vue sur tous vos clients.
            </div>
          </button>
          <button
            onClick={onChooseClient}
            style={{ width: 220, padding: "26px 20px", borderRadius: 16, border: "1px solid rgba(107,143,113,0.4)", background: "rgba(107,143,113,0.1)", cursor: "pointer", textAlign: "left" }}
          >
            <div style={{ fontSize: 22, marginBottom: 10 }}>◎</div>
            <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 17, color: TOKENS.paper }}>Espace Client</div>
            <div style={{ fontSize: 12.5, color: "rgba(246,244,239,0.62)", marginTop: 6, lineHeight: 1.5 }}>
              Connectez-vous avec le compte créé par votre coach.
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
