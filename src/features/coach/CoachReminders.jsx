import { TOKENS, secondaryBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState } from "../../components/Shared";
import { waLink, smsLink, telLink, buildReminderMessage } from "../../lib/reminders";

export function CoachReminders({ roster }) {
  const toRelaunch = roster.filter((c) => c.statut === "attention");
  const others = roster.filter((c) => c.statut !== "attention");

  const Row = ({ c, highlight }) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "14px 16px",
        borderRadius: 12,
        background: TOKENS.cardDark,
        border: highlight ? `1px solid rgba(180,101,74,0.4)` : "1px solid rgba(255,255,255,0.06)",
      }}
    >
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: "'Inter'", fontWeight: 700, fontSize: 14.5, color: TOKENS.paper }}>{c.nom}</div>
        <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)", marginTop: 2 }}>
          {c.focus} · dernière séance : {c.derniere_seance || "inconnue"}
          {!c.consent_auto_contact && <span style={{ color: TOKENS.clayText }}> · consentement RGPD non donné</span>}
        </div>
      </div>
      {c.telephone ? (
        <div style={{ display: "flex", gap: 8 }}>
          <a href={waLink(c.telephone, buildReminderMessage(c))} target="_blank" rel="noreferrer" style={{ ...secondaryBtn, textDecoration: "none", fontSize: 12, padding: "8px 14px", color: TOKENS.sageText }}>
            WhatsApp
          </a>
          <a href={smsLink(c.telephone, buildReminderMessage(c))} style={{ ...secondaryBtn, textDecoration: "none", fontSize: 12, padding: "8px 14px" }}>
            SMS
          </a>
          <a href={telLink(c.telephone)} style={{ ...secondaryBtn, textDecoration: "none", fontSize: 12, padding: "8px 14px", color: TOKENS.ember }}>
            Appeler
          </a>
        </div>
      ) : (
        <span style={{ fontSize: 12, color: "rgba(246,244,239,0.62)" }}>Pas de numéro renseigné</span>
      )}
    </div>
  );

  return (
    <div>
      <SectionHeader
        eyebrow="Aide à la relance"
        title="Relances"
        subtitle="Un clic ouvre WhatsApp, votre app SMS ou le téléphone avec le message déjà rédigé — l'envoi reste sous votre contrôle."
      />

      <div
        style={{
          padding: "12px 16px",
          borderRadius: 10,
          background: "rgba(226,113,29,0.08)",
          border: "1px solid rgba(226,113,29,0.25)",
          fontSize: 12.5,
          color: "rgba(246,244,239,0.7)",
          marginBottom: 24,
          lineHeight: 1.5,
        }}
      >
        Les relances automatiques (Twilio) ne sont pas encore branchées — ces boutons préparent le message et ouvrent
        votre app pour un envoi manuel en un geste. Prochaine itération une fois cette version stable.
      </div>

      {toRelaunch.length > 0 && (
        <>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: TOKENS.clayText, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
            À relancer en priorité
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 26 }}>
            {toRelaunch.map((c) => (
              <Row key={c.id} c={c} highlight />
            ))}
          </div>
        </>
      )}

      <div style={{ fontSize: 12.5, fontWeight: 700, color: "rgba(246,244,239,0.62)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
        Autres clients
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {others.length === 0 && <EmptyState text="Aucun autre client." />}
        {others.map((c) => (
          <Row key={c.id} c={c} />
        ))}
      </div>
    </div>
  );
}
